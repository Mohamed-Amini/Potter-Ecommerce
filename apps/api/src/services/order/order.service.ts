import {
  DEFAULT_LANGUAGE,
  MAX_ORDER_TOTAL_MINOR,
  type CreateOrderRequestPayload,
  type ProductId,
} from '@pottery/shared';
import { and, asc, eq, gte, inArray, sql } from 'drizzle-orm';
import { db } from '../../db/client';
import { orderRequestItems, orderRequests, products } from '../../db/schema';
import {
  ConflictError,
  NotFoundError,
  OutOfStockError,
  ValidationError,
  type Issue,
} from '../../errors';
import { isUniqueViolation } from '../../utils/pg-errors';
import { generateOrderCode } from './order-code';

const MAX_CODE_ATTEMPTS = 3;
const ORDER_CODE_CONSTRAINT = 'order_requests_order_code_unique';
const IDEMPOTENCY_KEY_CONSTRAINT = 'order_requests_idempotency_key_unique';

export interface CreateOrderOptions {
  idempotencyKey?: string | undefined;
  generateCode?: (() => string) | undefined;
  maxTotalMinor?: number | undefined;
}

export interface OrderLineSnapshot {
  product: {
    id: string;
    name: string;
    priceMinor: number;
  };
  quantity: number;
}

export interface CreateOrderResult {
  order: typeof orderRequests.$inferSelect;
  lines: OrderLineSnapshot[];
  replayed: boolean;
}

function hashOrderPayload(
  payload: CreateOrderRequestPayload,
  basketItems: Map<ProductId, number>,
): string {
  const canonical = JSON.stringify({
    customerName: payload.customerName,
    customerEmail: payload.customerEmail,
    customerPhone: payload.customerPhone,
    customerTelegram: payload.customerTelegram ?? null,
    note: payload.note ?? null,
    pickupTime: payload.pickupTime ?? null,
    language: payload.language ?? DEFAULT_LANGUAGE,
    items: Array.from(basketItems.entries()).sort(([a], [b]) => a.localeCompare(b)),
  });
  return new Bun.CryptoHasher('sha256').update(canonical).digest('hex');
}

async function loadExistingOrder(
  idempotencyKey: string,
  requestHash: string,
): Promise<CreateOrderResult | null> {
  const [existing] = await db
    .select()
    .from(orderRequests)
    .where(eq(orderRequests.idempotencyKey, idempotencyKey));

  if (!existing) return null;

  if (existing.idempotencyRequestHash !== requestHash) {
    throw new ConflictError(
      'Idempotency-Key',
      'This Idempotency-Key was already used with a different order request.',
    );
  }

  const savedItems = await db
    .select()
    .from(orderRequestItems)
    .where(eq(orderRequestItems.orderRequestId, existing.id))
    .orderBy(asc(orderRequestItems.productId));

  return {
    order: existing,
    lines: savedItems.map((item) => ({
      product: {
        id: item.productId,
        name: item.nameSnapshot,
        priceMinor: item.priceMinorSnapshot,
      },
      quantity: item.quantity,
    })),
    replayed: true,
  };
}

export async function createOrderRequest(
  payload: CreateOrderRequestPayload,
  options: CreateOrderOptions = {},
): Promise<CreateOrderResult> {
  const generateCode = options.generateCode ?? generateOrderCode;
  const maxTotalMinor = options.maxTotalMinor ?? MAX_ORDER_TOTAL_MINOR;
  const idempotencyKey = options.idempotencyKey;

  const basketItems = new Map<ProductId, number>();
  for (const item of payload.items) {
    const itemQuantity = basketItems.get(item.productId) ?? 0;
    basketItems.set(item.productId, itemQuantity + item.quantity);
  }

  const requestHash =
    idempotencyKey !== undefined ? hashOrderPayload(payload, basketItems) : undefined;

  if (idempotencyKey !== undefined && requestHash !== undefined) {
    const existing = await loadExistingOrder(idempotencyKey, requestHash);
    if (existing !== null) return existing;
  }

  const basketProductIds = Array.from<ProductId>(basketItems.keys());
  const rows = await db.select().from(products).where(inArray(products.id, basketProductIds));
  const productById = new Map(rows.map((row) => [row.id, row]));
  const issues: Issue[] = [];

  let itemsTotalMinor = 0n;
  const maxTotalBigInt = BigInt(maxTotalMinor);

  const lines: OrderLineSnapshot[] = [];
  for (const [productId, wantedQuantity] of basketItems) {
    const product = productById.get(productId);

    if (!product) {
      throw new NotFoundError('Product', productId);
    }

    if (wantedQuantity > product.stockCount) {
      issues.push({
        path: basketPath(payload, productId),
        message: `Only ${String(product.stockCount)} left`,
      });
    }
    itemsTotalMinor += BigInt(product.priceMinor) * BigInt(wantedQuantity);

    lines.push({
      product: { id: product.id, name: product.name, priceMinor: product.priceMinor },
      quantity: wantedQuantity,
    });
  }
  if (issues.length > 0) throw new OutOfStockError(issues);

  if (itemsTotalMinor > maxTotalBigInt) {
    throw new ValidationError([
      {
        path: 'items',
        message: 'Order total exceeds the maximum supported amount.',
      },
    ]);
  }

  const totalMinorNumber = Number(itemsTotalMinor);

  for (let attempt = 1; attempt <= MAX_CODE_ATTEMPTS; attempt++) {
    try {
      const created = await db.transaction(async (tx) => {
        const [order] = await tx
          .insert(orderRequests)
          .values({
            customerName: payload.customerName,
            customerPhone: payload.customerPhone,
            customerEmail: payload.customerEmail,
            orderCode: generateCode(),
            customerTelegram: payload.customerTelegram ?? null,
            note: payload.note ?? null,
            pickupTime: payload.pickupTime ?? null,
            language: payload.language ?? DEFAULT_LANGUAGE,
            idempotencyKey: idempotencyKey ?? null,
            idempotencyRequestHash: requestHash ?? null,
            itemsTotalMinor: totalMinorNumber,
          })
          .returning();

        if (!order) {
          throw new Error('Order insert returned no rows');
        }

        await tx.insert(orderRequestItems).values(
          lines.map(({ product, quantity }) => ({
            orderRequestId: order.id,
            productId: product.id,
            nameSnapshot: product.name,
            priceMinorSnapshot: product.priceMinor,
            quantity,
          })),
        );

        const inLockOrder = [...lines].sort((a, b) => a.product.id.localeCompare(b.product.id));
        for (const { product, quantity } of inLockOrder) {
          const updated = await tx
            .update(products)
            .set({ stockCount: sql`${products.stockCount} - ${quantity}` })
            .where(and(eq(products.id, product.id), gte(products.stockCount, quantity)))
            .returning({ stockCount: products.stockCount });

          if (updated.length === 0) {
            throw new OutOfStockError([
              {
                path: basketPath(payload, product.id),
                message: `${product.name} has just sold out`,
              },
            ]);
          }
        }
        return { order, lines, replayed: false };
      });
      return created;
    } catch (error) {
      if (
        idempotencyKey !== undefined &&
        requestHash !== undefined &&
        isUniqueViolation(error) &&
        error.cause.constraint_name === IDEMPOTENCY_KEY_CONSTRAINT
      ) {
        const existing = await loadExistingOrder(idempotencyKey, requestHash);
        if (existing !== null) return existing;
      }

      const codeWasTaken =
        isUniqueViolation(error) && error.cause.constraint_name === ORDER_CODE_CONSTRAINT;
      if (codeWasTaken && attempt < MAX_CODE_ATTEMPTS) continue;
      throw error;
    }
  }

  throw new Error('Could not create an order');
}

function basketPath(payload: CreateOrderRequestPayload, productId: string): string {
  const index = payload.items.findIndex((item) => item.productId === productId);
  return `items.${String(index)}.quantity`;
}
