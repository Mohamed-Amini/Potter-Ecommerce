import { Elysia } from 'elysia';
import {
  apiErrorSchema,
  createOrderRequestSchema,
  orderRequestSchema,
  type OrderRequest,
} from '@pottery/shared';
import type { orderRequests, products } from '../db/schema';
import { createOrderRequest } from '../services/order/order.service';
import { createRateLimiter } from '../plugins/rate-limit';
import { sendTelegramMessage } from '../services/telegram/telegram.service';
import { formatOrderMessage } from '../services/telegram/order-message';

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;

const orderRateLimiter = createRateLimiter({
  name: 'order-requests',
  maxRequests: 10,
  windowMs: FIFTEEN_MINUTES_MS,
});

type SavedOrder = typeof orderRequests.$inferSelect;
interface SavedLine {
  product: typeof products.$inferSelect;
  quantity: number;
}

function toOrderRequestResponse(order: SavedOrder, lines: SavedLine[]): OrderRequest {
  return orderRequestSchema.parse({
    id: order.id,
    orderCode: order.orderCode,
    referenceNumber: order.referenceNumber,
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    customerEmail: order.customerEmail,
    customerTelegram: order.customerTelegram,
    note: order.note,
    pickupTime: order.pickupTime,
    language: order.language,
    itemsTotalMinor: order.itemsTotalMinor,
    agreedTotalMinor: order.agreedTotalMinor,
    status: order.status,
    items: lines.map(({ product, quantity }) => ({
      productId: product.id,
      name: product.name,
      priceMinor: product.priceMinor,
      quantity,
    })),
    createdAt: order.createdAt.toISOString(),
  });
}

export const orderRequestRoute = new Elysia({ prefix: '/order-requests' })
  .use(orderRateLimiter)
  .post(
    '/',
    async ({ body, status }) => {
      const { order, lines } = await createOrderRequest(body);
      sendTelegramMessage(formatOrderMessage(order, lines)).catch((error: unknown) => {
        console.error('Telegram notification failed', error);
      });
      return status(201, toOrderRequestResponse(order, lines));
    },
    {
      body: createOrderRequestSchema,
      response: {
        201: orderRequestSchema,
        404: apiErrorSchema,
        409: apiErrorSchema,
        422: apiErrorSchema,
        429: apiErrorSchema,
      },
    },
  );
