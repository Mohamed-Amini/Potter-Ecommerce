import { afterEach, beforeEach, describe, expect, it, spyOn } from 'bun:test';
import { eq } from 'drizzle-orm';
import { app } from '../app';
import { env } from '../config/env';
import { db } from '../db/client';
import { categories, orderRequests, orderTelegramLinks, products } from '../db/schema';
import * as telegramService from '../services/telegram/telegram.service';

let productId: string;
let studioAlertSpy: ReturnType<typeof spyOn<typeof telegramService, 'sendTelegramMessage'>>;
let customerMsgSpy: ReturnType<typeof spyOn<typeof telegramService, 'sendCustomerTelegramMessage'>>;

async function createOrder(language: 'en' | 'ru' = 'en') {
  const res = await app.handle(
    new Request('http://localhost/order-requests', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        customerName: 'Masha',
        customerEmail: 'masha@example.com',
        customerPhone: '+79236546020',
        pickupTime: 'Sat, 16 Jan · 12:00–13:00',
        language,
        items: [{ productId, quantity: 1 }],
      }),
    }),
  );
  expect(res.status).toBe(201);
  return (await res.json()) as { id: string; orderCode: string; accessToken: string };
}

function sendWebhook(chatId: number, text: string, secret = env.TELEGRAM_WEBHOOK_SECRET) {
  return app.handle(
    new Request('http://localhost/telegram/webhook', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-telegram-bot-api-secret-token': secret,
      },
      body: JSON.stringify({ message: { chat: { id: chatId }, text } }),
    }),
  );
}

function extractStartToken(url: string): string {
  const parsed = new URL(url);
  const token = parsed.searchParams.get('start');
  if (!token) throw new Error('Missing start query param');
  return token;
}

beforeEach(async () => {
  studioAlertSpy = spyOn(telegramService, 'sendTelegramMessage').mockResolvedValue(undefined);
  customerMsgSpy = spyOn(telegramService, 'sendCustomerTelegramMessage').mockResolvedValue(
    undefined,
  );
  await db.delete(orderTelegramLinks);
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
      stockCount: 5,
      images: ['https://example.com/mug.jpg'],
    })
    .returning();
  if (!product) throw new Error('product insert returned no row');
  productId = product.id;
});

afterEach(() => {
  studioAlertSpy.mockRestore();
  customerMsgSpy.mockRestore();
});

describe('Telegram order tracking', () => {
  it('rejects webhook calls without the valid secret token', async () => {
    const res = await sendWebhook(777, '/start', 'wrong-secret-token');
    expect(res.status).toBe(401);
  });

  it('binds chat via single-use link, supports same-chat retry and return, blocks another chat, and keeps studio alerts separate', async () => {
    const order = await createOrder('en');
    studioAlertSpy.mockClear();

    const unauthLink = await app.handle(
      new Request(`http://localhost/my-orders/${order.orderCode}/telegram-link`, {
        method: 'POST',
      }),
    );
    expect(unauthLink.status).toBe(404);

    const linkRes = await app.handle(
      new Request(`http://localhost/my-orders/${order.orderCode}/telegram-link`, {
        method: 'POST',
        headers: { authorization: `Bearer ${order.accessToken}` },
      }),
    );
    expect(linkRes.status).toBe(201);
    const { url } = (await linkRes.json()) as { url: string };
    const startToken = extractStartToken(url);

    const bindRes = await sendWebhook(555001, `/start ${startToken}`);
    expect(bindRes.status).toBe(200);
    expect(await bindRes.json()).toEqual({ action: 'linked', orderCode: order.orderCode });
    expect(studioAlertSpy).toHaveBeenCalledTimes(0);
    expect(customerMsgSpy).toHaveBeenCalledTimes(1);
    expect(customerMsgSpy.mock.calls[0]?.[0]).toBe('555001');
    expect(customerMsgSpy.mock.calls[0]?.[1]).toContain(order.orderCode);

    const retrySameChat = await sendWebhook(555001, `/start ${startToken}`);
    expect(retrySameChat.status).toBe(200);
    expect(await retrySameChat.json()).toEqual({
      action: 'already_linked',
      orderCode: order.orderCode,
    });

    const stolenByOtherChat = await sendWebhook(999999, `/start ${startToken}`);
    expect(stolenByOtherChat.status).toBe(200);
    expect(await stolenByOtherChat.json()).toEqual({ action: 'expired_or_invalid' });

    const returnVisit = await sendWebhook(555001, '/start');
    expect(returnVisit.status).toBe(200);
    expect(await returnVisit.json()).toEqual({
      action: 'status_returned',
      orderCode: order.orderCode,
    });

    customerMsgSpy.mockClear();
    const statusRes = await app.handle(
      new Request(`http://localhost/admin/orders/${order.id}/status`, {
        method: 'PATCH',
        headers: {
          authorization: `Bearer ${env.STUDIO_API_TOKEN}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ status: 'paid' }),
      }),
    );
    expect(statusRes.status).toBe(200);
    expect(studioAlertSpy).toHaveBeenCalledTimes(0);
    expect(customerMsgSpy).toHaveBeenCalledTimes(1);
    expect(customerMsgSpy.mock.calls[0]?.[0]).toBe('555001');
    expect(customerMsgSpy.mock.calls[0]?.[1]).toContain('Paid');
  });

  it('rejects expired tracking links without binding the chat', async () => {
    const order = await createOrder('ru');

    const linkRes = await app.handle(
      new Request(`http://localhost/my-orders/${order.orderCode}/telegram-link`, {
        method: 'POST',
        headers: { authorization: `Bearer ${order.accessToken}` },
      }),
    );
    const { url } = (await linkRes.json()) as { url: string };
    const startToken = extractStartToken(url);

    await db
      .update(orderTelegramLinks)
      .set({ expiresAt: new Date(Date.now() - 60_000) })
      .where(eq(orderTelegramLinks.orderRequestId, order.id));

    const bindRes = await sendWebhook(555002, `/start ${startToken}`);
    expect(bindRes.status).toBe(200);
    expect(await bindRes.json()).toEqual({ action: 'expired_or_invalid' });

    const returnVisit = await sendWebhook(555002, '/start');
    expect(await returnVisit.json()).toEqual({ action: 'no_order' });
  });
});
