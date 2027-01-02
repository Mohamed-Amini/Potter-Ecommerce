import { Elysia } from 'elysia';
import {
  apiErrorSchema,
  createOrderRequestSchema,
  createOrderResponseSchema,
  type CreateOrderResponse,
} from '@pottery/shared';
import type { orderRequests, products } from '../db/schema';
import { createOrderRequest } from '../services/order/order.service';
import { sendTelegramMessage } from '../services/telegram/telegram.service';
import { formatOrderMessage } from '../services/telegram/order-message';

type SavedOrder = typeof orderRequests.$inferSelect;
interface SavedLine {
  product: typeof products.$inferSelect;
  quantity: number;
}

function toCreateOrderResponse(
  order: SavedOrder,
  lines: SavedLine[],
  accessToken: string,
  accessTokenExpiresAt: Date,
): CreateOrderResponse {
  return createOrderResponseSchema.parse({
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
    accessToken,
    accessTokenExpiresAt: accessTokenExpiresAt.toISOString(),
  });
}

export const orderRequestRoute = new Elysia({ prefix: '/order-requests' }).post(
  '/',
  async ({ body, set, status }) => {
    const { order, lines, accessToken, accessTokenExpiresAt } = await createOrderRequest(body);
    sendTelegramMessage(formatOrderMessage(order, lines)).catch((error: unknown) => {
      console.error('Telegram notification failed', error);
    });
    set.headers['cache-control'] = 'no-store';
    return status(201, toCreateOrderResponse(order, lines, accessToken, accessTokenExpiresAt));
  },
  {
    body: createOrderRequestSchema,
    response: {
      201: createOrderResponseSchema,
      404: apiErrorSchema,
      409: apiErrorSchema,
    },
  },
);
