import type { ContactKind, Language } from '@pottery/shared';
import type { contactMessages } from '../../db/schema';

type ContactForTgMessage = Pick<
  typeof contactMessages.$inferSelect,
  'name' | 'email' | 'phone' | 'telegram' | 'kind' | 'language' | 'message'
>;

const KIND_LABELS: Record<ContactKind, string> = {
  general: 'Вопрос',
  custom_order: 'Индивидуальный заказ',
};

const LANGUAGE_LABELS: Record<Language, string> = {
  ru: 'Русский (RU)',
  en: 'Английский (EN)',
};

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

export function formatContactMessage(contact: ContactForTgMessage): string {
  const headerLines = [
    `<b>Новое обращение (${KIND_LABELS[contact.kind]})</b>`,
    `<b>Имя:</b> ${escapeHtml(contact.name)}`,
    `<b>Язык:</b> ${LANGUAGE_LABELS[contact.language]}`,
  ];

  const contactLines = [
    `<b>Email:</b> ${escapeHtml(contact.email)}`,
    ...(contact.phone !== null ? [`<b>Телефон:</b> ${escapeHtml(contact.phone)}`] : []),
    ...(contact.telegram !== null
      ? [
          `<b>Telegram:</b> <a href="https://t.me/${encodeURIComponent(contact.telegram)}">@${escapeHtml(contact.telegram)}</a>`,
        ]
      : []),
  ];

  return [
    headerLines.join('\n'),
    contactLines.join('\n'),
    `<b>Сообщение:</b>\n${escapeHtml(contact.message)}`,
  ].join('\n\n');
}
