import { beforeEach, describe, expect, it } from 'bun:test';
import { eq } from 'drizzle-orm';
import { productIdSchema, type CreateOrderRequestPayload } from '@pottery/shared';
import { db } from '../../db/client';
import { categories, orderRequests, products } from '../../db/schema';
import { ConflictError, NotFoundError } from '../../errors';
import { getAdminOrderById, listAdminOrders, updateOrderStatus } from './admin-order.service';
import { expireUnpaidOrders, HOLD_MINUTES } from './expire-orders';
import { createOrderRequest } from './order.service';

let categoryId: string;

async function addProduct(slug: string, stockCount: number) {
  const [row] = await db
    .insert(products)
    .values({
      categoryId,
      slug,
      name: slug,
      description: 'Handmade',
      material: 'Stoneware',
      sizeLabel: '320 ml',
      priceMinor: 240_000,
      stockCount,
      images: ['https://example.com/a.jpg'],
    })
    .returning();
  if (!row) throw new Error('product insert returned no row');
  return row;
}

function basket(...items: [productId: string, quantity: number][]): CreateOrderRequestPayload {
  return {
    customerName: 'Masha',
    customerEmail: 'masha@example.com',
    customerPhone: '+79236546020',
    items: items.map(([productId, quantity]) => ({
      productId: productIdSchema.parse(productId),
      quantity,
    })),
  };
}

async function stockOf(productId: string) {
  const [row] = await db
    .select({ stockCount: products.stockCount })
    .from(products)
    .where(eq(products.id, productId));
  return row?.stockCount;
}

async function failureOf(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error('Expected this to fail, but it succeeded');
}

const afterHold = () => new Date(Date.now() + (HOLD_MINUTES + 60) * 60 * 1000);

beforeEach(async () => {
  await db.delete(orderRequests);
  await db.delete(products);
  await db.delete(categories);
  const [category] = await db.insert(categories).values({ slug: 'mugs', name: 'Mugs' }).returning();
  if (!category) throw new Error('category insert returned no row');
  categoryId = category.id;
});

describe('manual order management', () => {
  it('progresses an order through paid, preparing, ready, and collected with timestamps', async () => {
    const mug = await addProduct('mug', 4);
    const { order } = await createOrderRequest(basket([mug.id, 2]));

    const paid = await updateOrderStatus(order.id, { status: 'paid', agreedTotalMinor: 450_000 });
    expect(paid.status).toBe('paid');
    expect(paid.agreedTotalMinor).toBe(450_000);
    expect(paid.paidAt).not.toBeNull();

    const preparing = await updateOrderStatus(order.id, { status: 'preparing' });
    expect(preparing.status).toBe('preparing');
    expect(preparing.preparingAt).not.toBeNull();

    const ready = await updateOrderStatus(order.id, { status: 'ready' });
    expect(ready.status).toBe('ready');
    expect(ready.readyAt).not.toBeNull();

    const collected = await updateOrderStatus(order.id, { status: 'collected' });
    expect(collected.status).toBe('collected');
    expect(collected.collectedAt).not.toBeNull();
    expect(await stockOf(mug.id)).toBe(2);

    const fetched = await getAdminOrderById(order.id);
    expect(fetched.status).toBe('collected');
    expect(await listAdminOrders('collected')).toHaveLength(1);
    expect(await listAdminOrders('paid')).toHaveLength(0);
  });

  it('rejects skipping workflow steps or mutating terminal orders', async () => {
    const mug = await addProduct('mug', 4);
    const { order } = await createOrderRequest(basket([mug.id, 1]));

    expect(await failureOf(updateOrderStatus(order.id, { status: 'ready' }))).toBeInstanceOf(
      ConflictError,
    );
    expect(
      await failureOf(
        updateOrderStatus('00000000-0000-4000-8000-000000000009', { status: 'paid' }),
      ),
    ).toBeInstanceOf(NotFoundError);
  });

  it('returns stock only once when an order is cancelled twice', async () => {
    const mug = await addProduct('mug', 4);
    const { order } = await createOrderRequest(basket([mug.id, 2]));
    expect(await stockOf(mug.id)).toBe(2);

    const cancelled = await updateOrderStatus(order.id, { status: 'cancelled' });
    expect(cancelled.status).toBe('cancelled');
    expect(cancelled.cancelledAt).not.toBeNull();
    expect(await stockOf(mug.id)).toBe(4);

    expect(await failureOf(updateOrderStatus(order.id, { status: 'cancelled' }))).toBeInstanceOf(
      ConflictError,
    );
    expect(await stockOf(mug.id)).toBe(4);
  });

  it('handles payment racing with expiry cleanly without losing or duplicating stock', async () => {
    const mug = await addProduct('mug', 4);
    const { order } = await createOrderRequest(basket([mug.id, 2]));

    const [payResult, expireResult] = await Promise.allSettled([
      updateOrderStatus(order.id, { status: 'paid' }),
      expireUnpaidOrders(afterHold()),
    ]);

    const finalOrder = await getAdminOrderById(order.id);
    if (finalOrder.status === 'paid') {
      expect(payResult.status).toBe('fulfilled');
      expect(expireResult).toEqual({ status: 'fulfilled', value: 0 });
      expect(await stockOf(mug.id)).toBe(2);
    } else {
      expect(finalOrder.status).toBe('expired');
      expect(payResult.status).toBe('rejected');
      expect(expireResult).toEqual({ status: 'fulfilled', value: 1 });
      expect(await stockOf(mug.id)).toBe(4);
    }
  });

  it('returns stock only once when cancellation races with expiry', async () => {
    const mug = await addProduct('mug', 4);
    const { order } = await createOrderRequest(basket([mug.id, 2]));

    const [cancelResult, expireResult] = await Promise.allSettled([
      updateOrderStatus(order.id, { status: 'cancelled' }),
      expireUnpaidOrders(afterHold()),
    ]);

    const finalOrder = await getAdminOrderById(order.id);
    expect(['cancelled', 'expired']).toContain(finalOrder.status);
    if (finalOrder.status === 'cancelled') {
      expect(cancelResult.status).toBe('fulfilled');
      expect(expireResult).toEqual({ status: 'fulfilled', value: 0 });
    } else {
      expect(cancelResult.status).toBe('rejected');
      expect(expireResult).toEqual({ status: 'fulfilled', value: 1 });
    }
    expect(await stockOf(mug.id)).toBe(4);
  });
});
