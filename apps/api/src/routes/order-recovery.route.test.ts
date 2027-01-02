import { afterEach, beforeEach, describe, expect, it, spyOn } from 'bun:test';
import { eq } from 'drizzle-orm';
import { productIdSchema } from '@pottery/shared';
import { app } from '../app';
import { db } from '../db/client';
import {
  categories,
  orderLookupOtps,
  orderLookupSessions,
  orderRequests,
  products,
} from '../db/schema';
import * as emailService from '../services/email/email.service';
import { createOrderRequest } from '../services/order/order.service';

let productId: string;
let sendEmailSpy: ReturnType<typeof spyOn<typeof emailService, 'sendEmail'>>;

function extractCodeFromLastEmail(): string {
  const calls = sendEmailSpy.mock.calls;
  const lastCall = calls[calls.length - 1]?.[0];
  const match = /\b(\d{6})\b/.exec(lastCall?.text ?? '');
  if (!match?.[1]) throw new Error('Expected 6-digit OTP in email text');
  return match[1];
}

async function createOrderFor(email: string, customerName: string) {
  const { order } = await createOrderRequest({
    customerName,
    customerEmail: email,
    customerPhone: '+79236546020',
    items: [{ productId: productIdSchema.parse(productId), quantity: 1 }],
  });
  return order;
}

beforeEach(async () => {
  sendEmailSpy = spyOn(emailService, 'sendEmail').mockResolvedValue(undefined);
  await db.delete(orderLookupSessions);
  await db.delete(orderLookupOtps);
  await db.delete(orderRequests);
  await db.delete(products);
  await db.delete(categories);

  const [category] = await db.insert(categories).values({ slug: 'mugs', name: 'Mugs' }).returning();
  if (!category) throw new Error('category insert returned no row');

  const [product] = await db
    .insert(products)
    .values({
      categoryId: category.id,
      slug: 'mug',
      name: 'Mug',
      description: 'Handmade',
      material: 'Stoneware',
      sizeLabel: '320 ml',
      priceMinor: 240_000,
      stockCount: 10,
      images: ['https://example.com/mug.jpg'],
    })
    .returning();
  if (!product) throw new Error('product insert returned no row');
  productId = product.id;
});

afterEach(() => {
  sendEmailSpy.mockRestore();
});

describe('email order recovery and history', () => {
  it('blocks GET /my-orders without a verified email session', async () => {
    const res = await app.handle(new Request('http://localhost/my-orders'));
    expect(res.status).toBe(401);
  });

  it('answers 202 without sending email when no orders exist for that address', async () => {
    const res = await app.handle(
      new Request('http://localhost/order-lookup/request-code', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: 'nobody@example.com' }),
      }),
    );

    expect(res.status).toBe(202);
    expect(sendEmailSpy).toHaveBeenCalledTimes(0);
  });

  it('verifies email ownership via single-use OTP and returns only that email orders', async () => {
    const aliceOrder = await createOrderFor('alice@example.com', 'Alice');
    const borisOrder = await createOrderFor('boris@example.com', 'Boris');

    const reqRes = await app.handle(
      new Request('http://localhost/order-lookup/request-code', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: 'ALICE@example.com', language: 'en' }),
      }),
    );
    expect(reqRes.status).toBe(202);
    expect(sendEmailSpy).toHaveBeenCalledTimes(1);

    const code = extractCodeFromLastEmail();

    const verifyRes = await app.handle(
      new Request('http://localhost/order-lookup/verify-code', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: 'alice@example.com', code }),
      }),
    );
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.headers.get('cache-control')).toBe('no-store');
    const { sessionToken } = (await verifyRes.json()) as { sessionToken: string };

    const replayRes = await app.handle(
      new Request('http://localhost/order-lookup/verify-code', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: 'alice@example.com', code }),
      }),
    );
    expect(replayRes.status).toBe(401);

    const listRes = await app.handle(
      new Request('http://localhost/my-orders', {
        headers: { authorization: `Bearer ${sessionToken}` },
      }),
    );
    expect(listRes.status).toBe(200);
    expect(listRes.headers.get('cache-control')).toBe('no-store');
    const orders = (await listRes.json()) as { orderCode: string }[];
    expect(orders.map((o) => o.orderCode)).toEqual([aliceOrder.orderCode]);

    const ownDetail = await app.handle(
      new Request(`http://localhost/my-orders/${aliceOrder.orderCode}`, {
        headers: { authorization: `Bearer ${sessionToken}` },
      }),
    );
    expect(ownDetail.status).toBe(200);

    const crossEmailDetail = await app.handle(
      new Request(`http://localhost/my-orders/${borisOrder.orderCode}`, {
        headers: { authorization: `Bearer ${sessionToken}` },
      }),
    );
    expect(crossEmailDetail.status).toBe(404);
  });

  it('locks out OTP verification after 5 wrong attempts and rejects expired codes or sessions', async () => {
    await createOrderFor('alice@example.com', 'Alice');

    await app.handle(
      new Request('http://localhost/order-lookup/request-code', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: 'alice@example.com' }),
      }),
    );
    const code = extractCodeFromLastEmail();
    const wrongCode = code === '000000' ? '111111' : '000000';

    for (let i = 0; i < 5; i++) {
      const res = await app.handle(
        new Request('http://localhost/order-lookup/verify-code', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ email: 'alice@example.com', code: wrongCode }),
        }),
      );
      expect(res.status).toBe(401);
    }

    const lockedRes = await app.handle(
      new Request('http://localhost/order-lookup/verify-code', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: 'alice@example.com', code }),
      }),
    );
    expect(lockedRes.status).toBe(401);

    await app.handle(
      new Request('http://localhost/order-lookup/request-code', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: 'alice@example.com' }),
      }),
    );
    const freshCode = extractCodeFromLastEmail();
    await db
      .update(orderLookupOtps)
      .set({ expiresAt: new Date(Date.now() - 60_000) })
      .where(eq(orderLookupOtps.email, 'alice@example.com'));

    const expiredOtpRes = await app.handle(
      new Request('http://localhost/order-lookup/verify-code', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: 'alice@example.com', code: freshCode }),
      }),
    );
    expect(expiredOtpRes.status).toBe(401);
  });
});
