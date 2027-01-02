import { asc, desc, inArray } from 'drizzle-orm';
import { Elysia } from 'elysia';
import { apiErrorSchema, orderRequestSchema } from '@pottery/shared';
import { db } from '../db/client';
import { orderRequestItems, orderRequests } from '../db/schema';
import { studioAuthGuard } from '../plugins/studio-auth';

export const adminOrdersRoutes = new Elysia({ prefix: '/admin/orders' }).use(studioAuthGuard).get(
  '/',
  async () => {
    const orders = await db.select().from(orderRequests).orderBy(desc(orderRequests.createdAt));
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

    return orders.map((order) =>
      orderRequestSchema.parse({
        id: order.id,
        orderCode: order.orderCode,
        referenceNumber: order.referenceNumber,
        customerName: order.customerName,
        customerEmail: order.customerEmail,
        customerPhone: order.customerPhone,
        customerTelegram: order.customerTelegram,
        note: order.note,
        pickupTime: order.pickupTime,
        language: order.language,
        itemsTotalMinor: order.itemsTotalMinor,
        agreedTotalMinor: order.agreedTotalMinor,
        status: order.status,
        items: (itemsByOrder.get(order.id) ?? []).map((item) => ({
          productId: item.productId,
          name: item.nameSnapshot,
          priceMinor: item.priceMinorSnapshot,
          quantity: item.quantity,
        })),
        createdAt: order.createdAt.toISOString(),
      }),
    );
  },
  {
    response: {
      200: orderRequestSchema.array(),
      401: apiErrorSchema,
    },
  },
);
