import { asc, desc, eq, inArray, sql } from 'drizzle-orm';
import {
  adminOrderSchema,
  type AdminOrder,
  type ManualOrderStatus,
  type OrderStatus,
  type UpdateOrderStatusPayload,
} from '@pottery/shared';
import { db } from '../../db/client';
import { orderRequestItems, orderRequests, products } from '../../db/schema';
import { ConflictError, NotFoundError } from '../../errors';
import { notifyCustomerOrderStatus } from '../telegram/customer-tracking.service';

const ALLOWED_TRANSITIONS: Record<OrderStatus, readonly ManualOrderStatus[]> = {
  awaiting_payment: ['paid', 'cancelled'],
  paid: ['preparing', 'cancelled'],
  preparing: ['ready', 'cancelled'],
  ready: ['collected', 'cancelled'],
  collected: [],
  shipped: [],
  completed: [],
  expired: [],
  cancelled: [],
};

type OrderRow = typeof orderRequests.$inferSelect;
type ItemRow = typeof orderRequestItems.$inferSelect;

function toAdminOrder(order: OrderRow, items: ItemRow[]): AdminOrder {
  return adminOrderSchema.parse({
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

export async function listAdminOrders(statusFilter?: OrderStatus): Promise<AdminOrder[]> {
  const orders =
    statusFilter !== undefined
      ? await db
          .select()
          .from(orderRequests)
          .where(eq(orderRequests.status, statusFilter))
          .orderBy(desc(orderRequests.createdAt))
      : await db.select().from(orderRequests).orderBy(desc(orderRequests.createdAt));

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

  const itemsByOrder = new Map<string, ItemRow[]>();
  for (const item of items) {
    const list = itemsByOrder.get(item.orderRequestId) ?? [];
    list.push(item);
    itemsByOrder.set(item.orderRequestId, list);
  }

  return orders.map((order) => toAdminOrder(order, itemsByOrder.get(order.id) ?? []));
}

export async function getAdminOrderById(orderId: string): Promise<AdminOrder> {
  const [order] = await db.select().from(orderRequests).where(eq(orderRequests.id, orderId));
  if (!order) throw new NotFoundError('Order', orderId);

  const items = await db
    .select()
    .from(orderRequestItems)
    .where(eq(orderRequestItems.orderRequestId, order.id))
    .orderBy(asc(orderRequestItems.productId));

  return toAdminOrder(order, items);
}

export async function updateOrderStatus(
  orderId: string,
  payload: UpdateOrderStatusPayload,
  now = new Date(),
): Promise<AdminOrder> {
  const { updated, items } = await db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(orderRequests)
      .where(eq(orderRequests.id, orderId))
      .for('update');

    if (!existing) {
      throw new NotFoundError('Order', orderId);
    }

    const allowed = ALLOWED_TRANSITIONS[existing.status];
    if (!allowed.includes(payload.status)) {
      throw new ConflictError(
        'status',
        `Cannot change order from ${existing.status} to ${payload.status}.`,
      );
    }

    if (payload.agreedTotalMinor !== undefined && payload.status !== 'paid') {
      throw new ConflictError(
        'agreedTotalMinor',
        'agreedTotalMinor can only be set when marking an order as paid.',
      );
    }

    const timestampUpdate: Partial<typeof orderRequests.$inferInsert> = {
      status: payload.status,
      updatedAt: now,
    };

    if (payload.status === 'paid') {
      timestampUpdate.paidAt = now;
      if (payload.agreedTotalMinor !== undefined) {
        timestampUpdate.agreedTotalMinor = payload.agreedTotalMinor;
      }
    } else if (payload.status === 'preparing') {
      timestampUpdate.preparingAt = now;
    } else if (payload.status === 'ready') {
      timestampUpdate.readyAt = now;
    } else if (payload.status === 'collected') {
      timestampUpdate.collectedAt = now;
    } else {
      timestampUpdate.cancelledAt = now;
    }

    const [savedOrder] = await tx
      .update(orderRequests)
      .set(timestampUpdate)
      .where(eq(orderRequests.id, orderId))
      .returning();

    if (!savedOrder) {
      throw new Error('Order status update returned no rows');
    }

    const savedItems = await tx
      .select()
      .from(orderRequestItems)
      .where(eq(orderRequestItems.orderRequestId, orderId))
      .orderBy(asc(orderRequestItems.productId));

    if (payload.status === 'cancelled') {
      for (const item of savedItems) {
        await tx
          .update(products)
          .set({ stockCount: sql`${products.stockCount} + ${item.quantity}` })
          .where(eq(products.id, item.productId));
      }
    }

    return { updated: savedOrder, items: savedItems };
  });

  if (updated.customerTelegramChatId) {
    notifyCustomerOrderStatus(updated).catch((error: unknown) => {
      console.error('Customer Telegram notification failed', error);
    });
  }

  return toAdminOrder(updated, items);
}
