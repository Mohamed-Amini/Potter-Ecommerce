import { randomInt, timingSafeEqual } from 'node:crypto';
import { and, asc, desc, eq, gt, inArray, isNull, sql } from 'drizzle-orm';
import {
  DEFAULT_LANGUAGE,
  orderLookupSessionSchema,
  type CustomerOrder,
  type Language,
  type OrderLookupSession,
} from '@pottery/shared';
import { db } from '../../db/client';
import {
  orderLookupOtps,
  orderLookupSessions,
  orderRequestItems,
  orderRequests,
} from '../../db/schema';
import { NotFoundError, UnauthorizedError } from '../../errors';
import { formatOrderLookupOtpEmail, sendEmail } from '../email/email.service';
import { generateAccessToken, hashAccessToken, toCustomerOrder } from './order-access.service';

export const OTP_TTL_MS = 10 * 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;
export const LOOKUP_SESSION_TTL_MS = 30 * 60 * 1000;

function hashOtpCode(email: string, code: string): string {
  return new Bun.CryptoHasher('sha256').update(`${email}:${code}`).digest('hex');
}

function generateSixDigitCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, '0');
}

export async function requestOrderLookupCode(
  email: string,
  language: Language = DEFAULT_LANGUAGE,
  now = new Date(),
): Promise<void> {
  const [hasOrder] = await db
    .select({ id: orderRequests.id })
    .from(orderRequests)
    .where(eq(orderRequests.customerEmail, email))
    .limit(1);

  if (!hasOrder) {
    return;
  }

  const code = generateSixDigitCode();
  const expiresAt = new Date(now.getTime() + OTP_TTL_MS);

  await db.transaction(async (tx) => {
    await tx
      .update(orderLookupOtps)
      .set({ consumedAt: now })
      .where(and(eq(orderLookupOtps.email, email), isNull(orderLookupOtps.consumedAt)));

    await tx.insert(orderLookupOtps).values({
      email,
      codeHash: hashOtpCode(email, code),
      expiresAt,
    });
  });

  await sendEmail(formatOrderLookupOtpEmail(email, code, language));
}

export async function verifyOrderLookupCode(
  email: string,
  code: string,
  now = new Date(),
): Promise<OrderLookupSession> {
  const [otp] = await db
    .select()
    .from(orderLookupOtps)
    .where(
      and(
        eq(orderLookupOtps.email, email),
        isNull(orderLookupOtps.consumedAt),
        gt(orderLookupOtps.expiresAt, now),
      ),
    )
    .orderBy(desc(orderLookupOtps.createdAt))
    .limit(1);

  if (!otp || otp.attempts >= OTP_MAX_ATTEMPTS) {
    throw new UnauthorizedError('Invalid or expired verification code.');
  }

  const expected = Buffer.from(otp.codeHash, 'hex');
  const actual = Buffer.from(hashOtpCode(email, code), 'hex');
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    await db
      .update(orderLookupOtps)
      .set({ attempts: sql`${orderLookupOtps.attempts} + 1` })
      .where(eq(orderLookupOtps.id, otp.id));
    throw new UnauthorizedError('Invalid or expired verification code.');
  }

  const consumed = await db
    .update(orderLookupOtps)
    .set({ consumedAt: now })
    .where(and(eq(orderLookupOtps.id, otp.id), isNull(orderLookupOtps.consumedAt)))
    .returning({ id: orderLookupOtps.id });

  if (consumed.length === 0) {
    throw new UnauthorizedError('Invalid or expired verification code.');
  }

  const sessionToken = generateAccessToken();
  const expiresAt = new Date(now.getTime() + LOOKUP_SESSION_TTL_MS);

  await db.insert(orderLookupSessions).values({
    email,
    tokenHash: hashAccessToken(sessionToken),
    expiresAt,
  });

  return orderLookupSessionSchema.parse({
    sessionToken,
    expiresAt: expiresAt.toISOString(),
  });
}

async function resolveSessionEmail(
  rawSessionToken: string | null,
  now = new Date(),
): Promise<string | null> {
  if (!rawSessionToken) return null;
  const [session] = await db
    .select({ email: orderLookupSessions.email })
    .from(orderLookupSessions)
    .where(
      and(
        eq(orderLookupSessions.tokenHash, hashAccessToken(rawSessionToken)),
        isNull(orderLookupSessions.revokedAt),
        gt(orderLookupSessions.expiresAt, now),
      ),
    );
  return session?.email ?? null;
}

export async function listOrdersByRecoverySession(
  rawSessionToken: string | null,
  now = new Date(),
): Promise<CustomerOrder[]> {
  const email = await resolveSessionEmail(rawSessionToken, now);
  if (!email) {
    throw new UnauthorizedError('Verify your email to view past orders.');
  }

  const orders = await db
    .select()
    .from(orderRequests)
    .where(eq(orderRequests.customerEmail, email))
    .orderBy(desc(orderRequests.createdAt));

  if (orders.length === 0) return [];

  const items = await db
    .select()
    .from(orderRequestItems)
    .where(
      inArray(
        orderRequestItems.orderRequestId,
        orders.map((order) => order.id),
      ),
    )
    .orderBy(asc(orderRequestItems.productId));

  const itemsByOrder = new Map<string, (typeof items)[number][]>();
  for (const item of items) {
    const list = itemsByOrder.get(item.orderRequestId) ?? [];
    list.push(item);
    itemsByOrder.set(item.orderRequestId, list);
  }

  return orders.map((order) => toCustomerOrder(order, itemsByOrder.get(order.id) ?? []));
}

export async function getCustomerOrderByRecoverySession(
  orderCode: string,
  rawSessionToken: string | null,
  now = new Date(),
): Promise<CustomerOrder | null> {
  const email = await resolveSessionEmail(rawSessionToken, now);
  if (!email) return null;

  const normalizedCode = orderCode.trim().toUpperCase();
  const [order] = await db
    .select()
    .from(orderRequests)
    .where(
      and(eq(orderRequests.orderCode, normalizedCode), eq(orderRequests.customerEmail, email)),
    );

  if (!order) {
    throw new NotFoundError('Order', orderCode);
  }

  const items = await db
    .select()
    .from(orderRequestItems)
    .where(eq(orderRequestItems.orderRequestId, order.id))
    .orderBy(asc(orderRequestItems.productId));

  return toCustomerOrder(order, items);
}
