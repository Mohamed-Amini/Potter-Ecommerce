import { afterEach, beforeEach, describe, expect, it, spyOn } from 'bun:test';
import { eq } from 'drizzle-orm';
import { app } from '../app';
import { db } from '../db/client';
import { categories, orderRequests, products } from '../db/schema';
import * as telegramService from '../services/telegram/telegram.service';

let productId: string;
let sendTelegramSpy: ReturnType<typeof spyOn<typeof telegramService, 'sendTelegramMessage'>>;

function postOrder(payload: Record<string, unknown>, extraHeaders: Record<string, string> = {}) {
  return app.handle(
    new Request('http://localhost/order-requests', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...extraHeaders },
      body: JSON.stringify(payload),
    }),
  );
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

describe('POST /order-requests', () => {
  it('saves and returns normalized pickupTime and language and notifies Telegram in Russian', async () => {
    const response = await postOrder({
      customerName: 'Masha',
      customerEmail: 'masha@example.com',
      customerPhone: '+79236546020',
      pickupTime: '  Sat, 16 Jan\n   12:00–13:00  ',
      language: 'en',
      items: [{ productId, quantity: 1 }],
    });

    const body = (await response.json()) as { pickupTime: string | null; language: string };
    expect(response.status).toBe(201);
    expect(body.pickupTime).toBe('Sat, 16 Jan 12:00–13:00');
    expect(body.language).toBe('en');
    expect(sendTelegramSpy).toHaveBeenCalledTimes(1);
    const telegramText = sendTelegramSpy.mock.calls[0]?.[0] ?? '';
    expect(telegramText).toContain('<b>Самовывоз:</b> Sat, 16 Jan 12:00–13:00');
    expect(telegramText).toContain('<b>Язык:</b> Английский (EN)');
  });

  it('keeps legacy checkout payloads working with null pickupTime and ru language default', async () => {
    const response = await postOrder({
      customerName: 'Masha',
      customerEmail: 'masha@example.com',
      customerPhone: '+79236546020',
      items: [{ productId, quantity: 1 }],
    });

    const body = (await response.json()) as { pickupTime: string | null; language: string };
    expect(response.status).toBe(201);
    expect(body.pickupTime).toBeNull();
    expect(body.language).toBe('ru');
    expect(sendTelegramSpy).toHaveBeenCalledTimes(1);
    const telegramText = sendTelegramSpy.mock.calls[0]?.[0] ?? '';
    expect(telegramText).toContain('<b>Язык:</b> Русский (RU)');
    expect(telegramText).not.toContain('<b>Самовывоз:</b>');
  });

  it('accepts pickupTime that exceeds 120 raw characters before collapsing whitespace', async () => {
    const response = await postOrder({
      customerName: 'Masha',
      customerEmail: 'masha@example.com',
      customerPhone: '+79236546020',
      pickupTime: `Sat${' '.repeat(130)}12:00`,
      items: [{ productId, quantity: 1 }],
    });

    const body = (await response.json()) as { pickupTime: string | null };
    expect(response.status).toBe(201);
    expect(body.pickupTime).toBe('Sat 12:00');
  });

  it('answers 422 when pickupTime or language is explicitly null', async () => {
    const response = await postOrder({
      customerName: 'Masha',
      customerEmail: 'masha@example.com',
      customerPhone: '+79236546020',
      pickupTime: null,
      language: null,
      items: [{ productId, quantity: 1 }],
    });

    const body = (await response.json()) as { issues?: { path: string }[] };
    expect(response.status).toBe(422);
    expect(body.issues?.map((issue) => issue.path)).toEqual(['pickupTime', 'language']);
  });

  it('answers 422 when the email is longer than its column', async () => {
    const response = await postOrder({
      customerName: 'Masha',
      customerEmail: `${'m'.repeat(243)}@example.com`,
      customerPhone: '+79236546020',
      items: [{ productId: crypto.randomUUID(), quantity: 1 }],
    });

    const body = (await response.json()) as { issues?: { path: string; message: string }[] };
    expect(response.status).toBe(422);
    expect(body.issues?.map((issue) => issue.path)).toEqual(['customerEmail']);
    expect(body.issues?.[0]?.message).toContain('254');
  });

  it('answers 422 when pickupTime is blank or too long', async () => {
    const blankResponse = await postOrder({
      customerName: 'Masha',
      customerEmail: 'masha@example.com',
      customerPhone: '+79236546020',
      pickupTime: '   ',
      items: [{ productId, quantity: 1 }],
    });

    const blankBody = (await blankResponse.json()) as { issues?: { path: string }[] };
    expect(blankResponse.status).toBe(422);
    expect(blankBody.issues?.map((issue) => issue.path)).toEqual(['pickupTime']);

    const longResponse = await postOrder({
      customerName: 'Masha',
      customerEmail: 'masha@example.com',
      customerPhone: '+79236546020',
      pickupTime: 'a'.repeat(121),
      items: [{ productId, quantity: 1 }],
    });

    const longBody = (await longResponse.json()) as { issues?: { path: string }[] };
    expect(longResponse.status).toBe(422);
    expect(longBody.issues?.map((issue) => issue.path)).toEqual(['pickupTime']);
  });

  it('answers 422 when language is unsupported', async () => {
    const response = await postOrder({
      customerName: 'Masha',
      customerEmail: 'masha@example.com',
      customerPhone: '+79236546020',
      language: 'fr',
      items: [{ productId, quantity: 1 }],
    });

    const body = (await response.json()) as { issues?: { path: string }[] };
    expect(response.status).toBe(422);
    expect(body.issues?.map((issue) => issue.path)).toEqual(['language']);
  });

  it('returns the original order snapshot on retry, reserves stock once, and alerts studio once', async () => {
    const payload = {
      customerName: 'Masha',
      customerEmail: 'masha@example.com',
      customerPhone: '+79236546020',
      items: [{ productId, quantity: 2 }],
    };

    const first = await postOrder(payload, { 'Idempotency-Key': 'checkout-retry-001' });
    const firstBody = (await first.json()) as {
      id: string;
      orderCode: string;
      items: { name: string; priceMinor: number; quantity: number }[];
    };
    expect(first.status).toBe(201);
    expect(first.headers.get('idempotency-replayed')).toBeNull();

    await db
      .update(products)
      .set({ name: 'Renamed Mug', priceMinor: 999_000 })
      .where(eq(products.id, productId));

    const second = await postOrder(payload, { 'Idempotency-Key': 'checkout-retry-001' });
    const secondBody = (await second.json()) as {
      id: string;
      orderCode: string;
      items: { name: string; priceMinor: number; quantity: number }[];
    };
    expect(second.status).toBe(200);
    expect(second.headers.get('idempotency-replayed')).toBe('true');
    expect(secondBody).toEqual(firstBody);
    expect(secondBody.items[0]?.name).toBe('Speckled Mug');
    expect(secondBody.items[0]?.priceMinor).toBe(240_000);
    expect(sendTelegramSpy).toHaveBeenCalledTimes(1);

    const [product] = await db
      .select({ stockCount: products.stockCount })
      .from(products)
      .where(eq(products.id, productId));
    expect(product?.stockCount).toBe(3);
  });

  it('handles simultaneous double submits over HTTP with one order and one studio alert', async () => {
    const payload = {
      customerName: 'Masha',
      customerEmail: 'masha@example.com',
      customerPhone: '+79236546020',
      items: [{ productId, quantity: 5 }],
    };

    const [first, second] = await Promise.all([
      postOrder(payload, { 'Idempotency-Key': 'checkout-double-001' }),
      postOrder(payload, { 'Idempotency-Key': 'checkout-double-001' }),
    ]);

    const firstBody = (await first.json()) as { id: string };
    const secondBody = (await second.json()) as { id: string };
    expect([first.status, second.status].sort()).toEqual([200, 201]);
    expect(firstBody.id).toBe(secondBody.id);
    expect(sendTelegramSpy).toHaveBeenCalledTimes(1);

    const [product] = await db
      .select({ stockCount: products.stockCount })
      .from(products)
      .where(eq(products.id, productId));
    expect(product?.stockCount).toBe(0);
  });

  it('answers 409 when Idempotency-Key is reused with a different payload', async () => {
    const first = await postOrder(
      {
        customerName: 'Masha',
        customerEmail: 'masha@example.com',
        customerPhone: '+79236546020',
        items: [{ productId, quantity: 1 }],
      },
      { 'Idempotency-Key': 'checkout-conflict-001' },
    );
    expect(first.status).toBe(201);

    const second = await postOrder(
      {
        customerName: 'Masha',
        customerEmail: 'masha@example.com',
        customerPhone: '+79236546020',
        items: [{ productId, quantity: 2 }],
      },
      { 'Idempotency-Key': 'checkout-conflict-001' },
    );
    const body = (await second.json()) as { code: string; field?: string };
    expect(second.status).toBe(409);
    expect(body.code).toBe('CONFLICT');
    expect(body.field).toBe('Idempotency-Key');
    expect(sendTelegramSpy).toHaveBeenCalledTimes(1);
  });

  it('answers 422 when Idempotency-Key header is blank or invalid', async () => {
    const response = await postOrder(
      {
        customerName: 'Masha',
        customerEmail: 'masha@example.com',
        customerPhone: '+79236546020',
        items: [{ productId, quantity: 1 }],
      },
      { 'Idempotency-Key': 'invalid key with spaces' },
    );

    expect(response.status).toBe(422);
    expect(sendTelegramSpy).toHaveBeenCalledTimes(0);
  });
});
