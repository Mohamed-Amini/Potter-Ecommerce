import { randomBytes, timingSafeEqual } from 'node:crypto';
import { and, desc, eq, gt, isNull } from 'drizzle-orm';
import {
  telegramTrackingLinkSchema,
  type Language,
  type OrderStatus,
  type TelegramTrackingLink,
} from '@pottery/shared';
import { env } from '../../config/env';
import { db } from '../../db/client';
import { orderAccessTokens, orderRequests, orderTelegramLinks } from '../../db/schema';
import { NotFoundError, UnauthorizedError } from '../../errors';
import { hashAccessToken } from '../order/order-access.service';
import { sendCustomerTelegramMessage } from './telegram.service';

export const TELEGRAM_LINK_TTL_MS = 15 * 60 * 1000;

const STATUS_LABELS: Record<Language, Record<OrderStatus, string>> = {
  ru: {
    awaiting_payment: 'Ожидает оплаты',
    paid: 'Оплачен',
    preparing: 'Готовится к выдаче',
    ready: 'Готов к самовывозу',
    collected: 'Выдан',
    shipped: 'Отправлен',
    completed: 'Завершён',
    expired: 'Истёк срок оплаты',
    cancelled: 'Отменён',
  },
  en: {
    awaiting_payment: 'Awaiting payment',
    paid: 'Paid',
    preparing: 'Preparing for pickup',
    ready: 'Ready for pickup',
    collected: 'Collected',
    shipped: 'Shipped',
    completed: 'Completed',
    expired: 'Hold expired',
    cancelled: 'Cancelled',
  },
};

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function sha256Bytes(value: string): Buffer {
  return Buffer.from(new Bun.CryptoHasher('sha256').update(value).digest());
}

export function assertTelegramWebhookSecret(headerValue: string | null | undefined): void {
  if (!headerValue) {
    throw new UnauthorizedError('Invalid Telegram webhook secret.');
  }
  const expected = sha256Bytes(env.TELEGRAM_WEBHOOK_SECRET);
  const actual = sha256Bytes(headerValue);
  if (!timingSafeEqual(expected, actual)) {
    throw new UnauthorizedError('Invalid Telegram webhook secret.');
  }
}

export function formatCustomerOrderStatus(
  order: Pick<
    typeof orderRequests.$inferSelect,
    'orderCode' | 'referenceNumber' | 'status' | 'pickupTime' | 'language'
  >,
): string {
  const statusText = STATUS_LABELS[order.language][order.status];
  if (order.language === 'en') {
    const lines = [
      `<b>Pottery Market · Order #${String(order.referenceNumber)} (${escapeHtml(order.orderCode)})</b>`,
      `Status: <b>${statusText}</b>`,
      ...(order.pickupTime !== null ? [`Pickup preference: ${escapeHtml(order.pickupTime)}`] : []),
    ];
    return lines.join('\n');
  }
  const lines = [
    `<b>Pottery Market · Заказ #${String(order.referenceNumber)} (${escapeHtml(order.orderCode)})</b>`,
    `Статус: <b>${statusText}</b>`,
    ...(order.pickupTime !== null ? [`Самовывоз: ${escapeHtml(order.pickupTime)}`] : []),
  ];
  return lines.join('\n');
}

export async function notifyCustomerOrderStatus(
  order: Pick<
    typeof orderRequests.$inferSelect,
    | 'orderCode'
    | 'referenceNumber'
    | 'status'
    | 'pickupTime'
    | 'language'
    | 'customerTelegramChatId'
  >,
): Promise<void> {
  if (!order.customerTelegramChatId) return;
  await sendCustomerTelegramMessage(order.customerTelegramChatId, formatCustomerOrderStatus(order));
}

export async function createTelegramTrackingLink(
  orderCode: string,
  rawAccessToken: string | null,
  now = new Date(),
): Promise<TelegramTrackingLink> {
  if (!rawAccessToken) {
    throw new NotFoundError('Order', orderCode);
  }

  const normalizedCode = orderCode.trim().toUpperCase();
  const [authorized] = await db
    .select({ orderId: orderRequests.id })
    .from(orderAccessTokens)
    .innerJoin(orderRequests, eq(orderAccessTokens.orderRequestId, orderRequests.id))
    .where(
      and(
        eq(orderAccessTokens.tokenHash, hashAccessToken(rawAccessToken)),
        eq(orderRequests.orderCode, normalizedCode),
        isNull(orderAccessTokens.revokedAt),
        gt(orderAccessTokens.expiresAt, now),
      ),
    );

  if (!authorized) {
    throw new NotFoundError('Order', orderCode);
  }

  const rawLinkToken = randomBytes(16).toString('base64url');
  const expiresAt = new Date(now.getTime() + TELEGRAM_LINK_TTL_MS);

  await db.transaction(async (tx) => {
    await tx
      .update(orderTelegramLinks)
      .set({ consumedAt: now })
      .where(
        and(
          eq(orderTelegramLinks.orderRequestId, authorized.orderId),
          isNull(orderTelegramLinks.consumedAt),
        ),
      );

    await tx.insert(orderTelegramLinks).values({
      orderRequestId: authorized.orderId,
      tokenHash: hashAccessToken(rawLinkToken),
      expiresAt,
    });
  });

  return telegramTrackingLinkSchema.parse({
    url: `https://t.me/${env.TELEGRAM_BOT_USERNAME}?start=${rawLinkToken}`,
    expiresAt: expiresAt.toISOString(),
  });
}

export interface TelegramUpdatePayload {
  message?:
    | {
        chat: { id: number };
        text?: string | undefined;
      }
    | undefined;
}

export interface TelegramWebhookResult {
  action:
    'ignored' | 'linked' | 'already_linked' | 'expired_or_invalid' | 'status_returned' | 'no_order';
  orderCode?: string;
}

export async function handleTelegramWebhookUpdate(
  update: TelegramUpdatePayload,
  now = new Date(),
): Promise<TelegramWebhookResult> {
  const message = update.message;
  const text = message?.text?.trim();
  if (!message || !text) {
    return { action: 'ignored' };
  }

  const chatId = String(message.chat.id);
  const startMatch = /^\/start(?:@\w+)?(?:\s+(\S+))?$/i.exec(text);
  const isStatusCmd = /^\/status(?:@\w+)?$/i.test(text);

  if (!startMatch && !isStatusCmd) {
    return { action: 'ignored' };
  }

  const token = startMatch?.[1];

  if (token) {
    const tokenHash = hashAccessToken(token);
    const [link] = await db
      .select()
      .from(orderTelegramLinks)
      .where(eq(orderTelegramLinks.tokenHash, tokenHash));

    if (!link) {
      await sendCustomerTelegramMessage(
        chatId,
        'Эта ссылка для отслеживания недействительна или устарела. Откройте страницу заказа и создайте новую ссылку.',
      );
      return { action: 'expired_or_invalid' };
    }

    if (link.consumedAt !== null) {
      if (link.consumedByChatId === chatId) {
        const [order] = await db
          .select()
          .from(orderRequests)
          .where(eq(orderRequests.id, link.orderRequestId));
        if (order) {
          await sendCustomerTelegramMessage(chatId, formatCustomerOrderStatus(order));
          return { action: 'already_linked', orderCode: order.orderCode };
        }
      }
      await sendCustomerTelegramMessage(
        chatId,
        'Эта ссылка уже использована или устарела. Откройте страницу заказа и создайте новую ссылку.',
      );
      return { action: 'expired_or_invalid' };
    }

    if (link.expiresAt <= now) {
      await sendCustomerTelegramMessage(
        chatId,
        'Срок действия ссылки истёк. Откройте страницу заказа и создайте новую ссылку.',
      );
      return { action: 'expired_or_invalid' };
    }

    const linkedOrder = await db.transaction(async (tx) => {
      const consumed = await tx
        .update(orderTelegramLinks)
        .set({ consumedAt: now, consumedByChatId: chatId })
        .where(
          and(
            eq(orderTelegramLinks.id, link.id),
            isNull(orderTelegramLinks.consumedAt),
            gt(orderTelegramLinks.expiresAt, now),
          ),
        )
        .returning({ orderRequestId: orderTelegramLinks.orderRequestId });

      if (consumed.length === 0) return null;

      const [order] = await tx
        .update(orderRequests)
        .set({ customerTelegramChatId: chatId, telegramLinkedAt: now, updatedAt: now })
        .where(eq(orderRequests.id, link.orderRequestId))
        .returning();

      return order ?? null;
    });

    if (!linkedOrder) {
      await sendCustomerTelegramMessage(
        chatId,
        'Эта ссылка уже использована или устарела. Откройте страницу заказа и создайте новую ссылку.',
      );
      return { action: 'expired_or_invalid' };
    }

    await sendCustomerTelegramMessage(chatId, formatCustomerOrderStatus(linkedOrder));
    return { action: 'linked', orderCode: linkedOrder.orderCode };
  }

  const [boundOrder] = await db
    .select()
    .from(orderRequests)
    .where(eq(orderRequests.customerTelegramChatId, chatId))
    .orderBy(desc(orderRequests.telegramLinkedAt))
    .limit(1);

  if (!boundOrder) {
    await sendCustomerTelegramMessage(
      chatId,
      'У вас пока нет привязанного заказа. Нажмите «Отслеживать в Telegram» на странице вашего заказа.',
    );
    return { action: 'no_order' };
  }

  await sendCustomerTelegramMessage(chatId, formatCustomerOrderStatus(boundOrder));
  return { action: 'status_returned', orderCode: boundOrder.orderCode };
}
