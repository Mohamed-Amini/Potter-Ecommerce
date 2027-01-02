import { env } from '../../config/env';

async function sendToChat(chatId: string, text: string): Promise<void> {
  const response = await fetch(
    `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`,
    {
      method: 'POST',
      signal: AbortSignal.timeout(10_000),
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'HTML' }),
    },
  );

  if (!response.ok) {
    const reply = await response.text();
    throw new Error(`Telegram sendMessage failed: ${String(response.status)} ${reply}`);
  }
}

export async function sendTelegramMessage(text: string): Promise<void> {
  await sendToChat(env.TELEGRAM_CHAT_ID, text);
}

export async function sendCustomerTelegramMessage(chatId: string, text: string): Promise<void> {
  await sendToChat(chatId, text);
}
