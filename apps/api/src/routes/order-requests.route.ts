import { Elysia } from 'elysia';
import { z } from 'zod';
import {
  apiErrorSchema,
  createOrderRequestSchema,
  idempotencyKeySchema,
  orderRequestSchema,
  type OrderRequest,
} from '@pottery/shared';
import type { orderRequests } from '../db/schema';
import { createOrderRequest, type OrderLineSnapshot } from '../services/order/order.service';
import { sendTelegramMessage } from '../services/telegram/telegram.service';
import { formatOrderMessage } from '../services/telegram/order-message';

type SavedOrder = typeof orderRequests.$inferSelect;

const orderRequestHeadersSchema = z.object({
  'idempotency-key': idempotencyKeySchema.optional(),
});

function toOrderRequestResponse(order: SavedOrder, lines: OrderLineSnapshot[]): OrderRequest {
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

export const orderRequestRoute = new Elysia({ prefix: '/order-requests' }).post(
  '/',
  async ({ body, headers, set, status }) => {
    const { order, lines, replayed } = await createOrderRequest(body, {
      idempotencyKey: headers['idempotency-key'],
    });
    if (!replayed) {
      sendTelegramMessage(formatOrderMessage(order, lines)).catch((error: unknown) => {
        console.error('Telegram notification failed', error);
      });
      return status(201, toOrderRequestResponse(order, lines));
    }
    set.headers['idempotency-replayed'] = 'true';
    return status(200, toOrderRequestResponse(order, lines));
  },
  {
    headers: orderRequestHeadersSchema,
    body: createOrderRequestSchema,
    response: {
      200: orderRequestSchema,
      201: orderRequestSchema,
      404: apiErrorSchema,
      409: apiErrorSchema,
      422: apiErrorSchema,
    },
  },
);
