import { describe, expect, it } from 'bun:test';
import { formatOrderMessage } from './order-message';
import type { LineForTgMessage, OrderForTgMessage } from './order-message.type';

const sampleLines: LineForTgMessage[] = [
  { product: { name: 'Speckled <Mug>', priceMinor: 240_000 }, quantity: 2 },
];

function makeOrder(overrides: Partial<OrderForTgMessage> = {}): OrderForTgMessage {
  return {
    referenceNumber: 42,
    customerName: 'Masha & Co',
    customerPhone: '+79236546020',
    customerEmail: 'masha@example.com',
    customerTelegram: 'masha_pottery',
    itemsTotalMinor: 480_000,
    pickupTime: 'Sat, 16 Jan · 12:00–13:00',
    language: 'ru',
    ...overrides,
  };
}

describe('formatOrderMessage', () => {
  it('formats the notification in Russian with escaped pickup time even for English orders', () => {
    const text = formatOrderMessage(
      makeOrder({ language: 'en', pickupTime: 'Sat <12:00 & 13:00>' }),
      sampleLines,
    );

    expect(text).toContain('<b>Новый заказ #42</b>');
    expect(text).toContain('<b>Клиент:</b> Masha &amp; Co');
    expect(text).toContain('<b>Язык:</b> Английский (EN)');
    expect(text).toContain('<b>Самовывоз:</b> Sat &lt;12:00 &amp; 13:00&gt;');
    expect(text).toContain('• Speckled &lt;Mug&gt; × 2 —');
    expect(text).toContain('<a href="https://t.me/masha_pottery">@masha_pottery</a>');
  });

  it('omits pickup time and Telegram lines when null', () => {
    const text = formatOrderMessage(
      makeOrder({ pickupTime: null, customerTelegram: null, language: 'ru' }),
      sampleLines,
    );

    expect(text).toContain('<b>Язык:</b> Русский (RU)');
    expect(text).not.toContain('<b>Самовывоз:</b>');
    expect(text).not.toContain('<b>Telegram:</b>');
  });
});
