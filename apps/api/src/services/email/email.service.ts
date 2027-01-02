import type { Language } from '@pottery/shared';

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
}

export function formatOrderLookupOtpEmail(
  email: string,
  code: string,
  language: Language,
): EmailMessage {
  if (language === 'en') {
    return {
      to: email,
      subject: 'Your Pottery Market verification code',
      text: `Use code ${code} to view your Pottery Market orders. This code expires in 10 minutes.`,
    };
  }
  return {
    to: email,
    subject: 'Код подтверждения Pottery Market',
    text: `Используйте код ${code}, чтобы посмотреть ваши заказы Pottery Market. Код действует 10 минут.`,
  };
}

export async function sendEmail(message: EmailMessage): Promise<void> {
  await Promise.resolve();
  console.info(`Email delivery queued for ${message.to}: ${message.subject}`);
}
