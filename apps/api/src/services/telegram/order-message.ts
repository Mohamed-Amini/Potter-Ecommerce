import type { Language } from '@pottery/shared';
import type { LineForTgMessage, OrderForTgMessage } from './order-message.type';

const LANGUAGE_LABELS: Record<Language, string> = {
  ru: 'Русский (RU)',
  en: 'Английский (EN)',
};

function formatRub(minor: number): string {
  return new Intl.NumberFormat('ru-RU', {
    style: 'currency',
    currency: 'RUB',
    maximumFractionDigits: 0,
  }).format(minor / 100);
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

export function formatOrderMessage(order: OrderForTgMessage, lines: LineForTgMessage[]): string {
  const customerLines = [
    `<b>Новый заказ #${String(order.referenceNumber)}</b>`,
    `<b>Клиент:</b> ${escapeHtml(order.customerName)}`,
    `<b>Язык:</b> ${LANGUAGE_LABELS[order.language]}`,
    ...(order.pickupTime !== null ? [`<b>Самовывоз:</b> ${escapeHtml(order.pickupTime)}`] : []),
  ];

  const contactLines = [
    `<b>Контакты:</b>`,
    `<b>Телефон:</b> ${escapeHtml(order.customerPhone)}`,
    `<b>Email:</b> ${escapeHtml(order.customerEmail)}`,
    ...(order.customerTelegram !== null
      ? [
          `<b>Telegram:</b> <a href="https://t.me/${encodeURIComponent(order.customerTelegram)}">@${escapeHtml(order.customerTelegram)}</a>`,
        ]
      : []),
  ];

  const itemLines = [
    `<b>Товары:</b>`,
    ...lines.map(
      (line) =>
        `• ${escapeHtml(line.product.name)} × ${String(line.quantity)} — ${formatRub(line.product.priceMinor * line.quantity)}`,
    ),
    `<b>Итого:</b> ${formatRub(order.itemsTotalMinor)}`,
  ];

  return [customerLines.join('\n'), contactLines.join('\n'), itemLines.join('\n')].join('\n\n');
}
