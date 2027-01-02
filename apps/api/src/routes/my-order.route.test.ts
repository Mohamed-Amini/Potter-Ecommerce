import { afterEach, beforeEach, describe, expect, it, spyOn } from 'bun:test';
import { eq } from 'drizzle-orm';
import { app } from '../app';
import { env } from '../config/env';
import { db } from '../db/client';
import { categories, orderAccessTokens, orderRequests, products } from '../db/schema';
import * as telegramService from '../services/telegram/telegram.service';

let productId: string;
let sendTelegramSpy: ReturnType<typeof spyOn<typeof telegramService, 'sendTelegramMessage'>>;

async function createOrder(customerName: string, pickupTime?: string) {
  const response = await app.handle(
    new Request('http://localhost/order-requests', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        customerName,
        customerEmail: `${customerName.toLowerCase()}@example.com`,
        customerPhone: '+79236546020',
        ...(pickupTime !== undefined ? { pickupTime } : {}),
        language: 'en',
        items: [{ productId, quantity: 1 }],
      }),
    }),
  );
  expect(response.status).toBe(201);
  return (await response.json()) as {
    id: string;
    orderCode: string;
    accessToken: string;
    accessTokenExpiresAt: string;
  };
}

beforeEach(async () => {
  sendTelegramSpy = spyOn(telegramService, 'sendTelegramMessage').mockResolvedValue(undefined);
  await db.delete(orderRequests);
  await db.delete(products);
  await db.delete(categories);

  const [category] = await db.insert(categories).values({ slug: 'mugs', name: 'Mugs' }).returning();
  if (!category) throw new Error('category insert returned no row');

  const [product] = await db
    .insert(products)
    .values({
      categoryId: category.id,
      slug: 'speckled-mug',
      name: 'Speckled Mug',
      description: 'Handmade',
      material: 'Stoneware',
      sizeLabel: '320 ml',
      priceMinor: 240_000,
      stockCount: 5,
      images: ['https://example.com/mug.jpg'],
    })
    .returning();
  if (!product) throw new Error('product insert returned no row');
  productId = product.id;
});

afterEach(() => {
  sendTelegramSpy.mockRestore();
});

describe('GET /my-orders/:orderCode', () => {
  it('returns saved order, item snapshots, pickup preference, and status with valid Bearer token', async () => {
    const created = await createOrder('Masha', 'Sat, 16 Jan · 12:00–13:00');

    await db
      .update(products)
      .set({ name: 'Changed Product Name', priceMinor: 999_000 })
      .where(eq(products.id, productId));

    const response = await app.handle(
      new Request(`http://localhost/my-orders/${created.orderCode}`, {
        headers: { authorization: `Bearer ${created.accessToken}` },
      }),
    );

    const body = (await response.json()) as {
      orderCode: string;
      pickupTime: string | null;
      status: string;
      items: { name: string; priceMinor: number; quantity: number }[];
    };
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(body).toMatchObject({
      orderCode: created.orderCode,
      pickupTime: 'Sat, 16 Jan · 12:00–13:00',
      status: 'awaiting_payment',
      items: [{ name: 'Speckled Mug', priceMinor: 240_000, quantity: 1 }],
    });
  });

  it('never grants access with only the 6-character orderCode', async () => {
    const created = await createOrder('Masha');

    const noAuth = await app.handle(new Request(`http://localhost/my-orders/${created.orderCode}`));
    expect(noAuth.status).toBe(404);
    expect(noAuth.headers.get('cache-control')).toBe('no-store');

    const wrongToken = await app.handle(
      new Request(`http://localhost/my-orders/${created.orderCode}`, {
        headers: { authorization: 'Bearer wrong-token-value' },
      }),
    );
    expect(wrongToken.status).toBe(404);
  });

  it('blocks cross-order access when order A token is used against order B code', async () => {
    const orderA = await createOrder('Alice');
    const orderB = await createOrder('Boris');

    const crossRes = await app.handle(
      new Request(`http://localhost/my-orders/${orderB.orderCode}`, {
        headers: { authorization: `Bearer ${orderA.accessToken}` },
      }),
    );
    expect(crossRes.status).toBe(404);
  });

  it('blocks access after studio revokes the order credential', async () => {
    const created = await createOrder('Masha');

    const revokeRes = await app.handle(
      new Request(`http://localhost/admin/orders/${created.id}/access-tokens/revoke`, {
        method: 'POST',
        headers: { authorization: `Bearer ${env.STUDIO_API_TOKEN}` },
      }),
    );
    expect(revokeRes.status).toBe(200);
    expect(await revokeRes.json()).toEqual({ revokedCount: 1 });

    const afterRevoke = await app.handle(
      new Request(`http://localhost/my-orders/${created.orderCode}`, {
        headers: { authorization: `Bearer ${created.accessToken}` },
      }),
    );
    expect(afterRevoke.status).toBe(404);
  });

  it('blocks access when the order credential has expired', async () => {
    const created = await createOrder('Masha');

    await db
      .update(orderAccessTokens)
      .set({ expiresAt: new Date(Date.now() - 60_000) })
      .where(eq(orderAccessTokens.orderRequestId, created.id));

    const expiredRes = await app.handle(
      new Request(`http://localhost/my-orders/${created.orderCode}`, {
        headers: { authorization: `Bearer ${created.accessToken}` },
      }),
    );
    expect(expiredRes.status).toBe(404);
  });
});
