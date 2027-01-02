import { randomBytes } from 'node:crypto';
import { and, asc, eq, gt, isNull } from 'drizzle-orm';
import { customerOrderSchema, type CustomerOrder } from '@pottery/shared';
import { db } from '../../db/client';
import { orderAccessTokens, orderRequestItems, orderRequests } from '../../db/schema';
import { NotFoundError } from '../../errors';

export const ORDER_ACCESS_TTL_DAYS = 90;

export function hashAccessToken(rawToken: string): string {
  return new Bun.CryptoHasher('sha256').update(rawToken).digest('hex');
}

export function generateAccessToken(): string {
  return randomBytes(32).toString('base64url');
}

export function defaultAccessTokenExpiry(now = new Date()): Date {
  return new Date(now.getTime() + ORDER_ACCESS_TTL_DAYS * 24 * 60 * 60 * 1000);
}

export function extractBearerToken(authorizationHeader: string | null | undefined): string | null {
  if (!authorizationHeader) return null;
  const match = /^Bearer\s+(\S+)$/i.exec(authorizationHeader.trim());
  return match?.[1] ?? null;
}

export function toCustomerOrder(
  order: typeof orderRequests.$inferSelect,
  items: (typeof orderRequestItems.$inferSelect)[],
): CustomerOrder {
  return customerOrderSchema.parse({
    orderCode: order.orderCode,
    referenceNumber: order.referenceNumber,
    customerName: order.customerName,
    pickupTime: order.pickupTime,
    language: order.language,
    itemsTotalMinor: order.itemsTotalMinor,
    agreedTotalMinor: order.agreedTotalMinor,
    status: order.status,
    items: items.map((item) => ({
      productId: item.productId,
      name: item.nameSnapshot,
      priceMinor: item.priceMinorSnapshot,
      quantity: item.quantity,
    })),
    paidAt: order.paidAt ? order.paidAt.toISOString() : null,
    preparingAt: order.preparingAt ? order.preparingAt.toISOString() : null,
    readyAt: order.readyAt ? order.readyAt.toISOString() : null,
    collectedAt: order.collectedAt ? order.collectedAt.toISOString() : null,
    expiredAt: order.expiredAt ? order.expiredAt.toISOString() : null,
    cancelledAt: order.cancelledAt ? order.cancelledAt.toISOString() : null,
    createdAt: order.createdAt.toISOString(),
    updatedAt: order.updatedAt.toISOString(),
  });
}

export async function getCustomerOrderByAccessToken(
  orderCode: string,
  rawToken: string | null,
  now = new Date(),
): Promise<CustomerOrder> {
  if (!rawToken) {
    throw new NotFoundError('Order', orderCode);
  }

  const normalizedCode = orderCode.trim().toUpperCase();
  const tokenHash = hashAccessToken(rawToken);

  const [row] = await db
    .select({ order: orderRequests })
    .from(orderAccessTokens)
    .innerJoin(orderRequests, eq(orderAccessTokens.orderRequestId, orderRequests.id))
    .where(
      and(
        eq(orderAccessTokens.tokenHash, tokenHash),
        eq(orderRequests.orderCode, normalizedCode),
        isNull(orderAccessTokens.revokedAt),
        gt(orderAccessTokens.expiresAt, now),
      ),
    );

  if (!row) {
    throw new NotFoundError('Order', orderCode);
  }

  const items = await db
    .select()
    .from(orderRequestItems)
    .where(eq(orderRequestItems.orderRequestId, row.order.id))
    .orderBy(asc(orderRequestItems.productId));

  return toCustomerOrder(row.order, items);
}

export async function revokeOrderAccessTokens(orderId: string, now = new Date()): Promise<number> {
  const [order] = await db
    .select({ id: orderRequests.id })
    .from(orderRequests)
    .where(eq(orderRequests.id, orderId));

  if (!order) {
    throw new NotFoundError('Order', orderId);
  }

  const revoked = await db
    .update(orderAccessTokens)
    .set({ revokedAt: now })
    .where(and(eq(orderAccessTokens.orderRequestId, orderId), isNull(orderAccessTokens.revokedAt)))
    .returning({ id: orderAccessTokens.id });

  return revoked.length;
}
