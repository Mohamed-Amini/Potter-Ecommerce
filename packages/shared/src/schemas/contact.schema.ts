import { z } from 'zod';
import { languageSchema } from './language.schema';

const toRussianE164 = (raw: string): string => {
  const compact = raw.replace(/[\s()\-.]/g, '');
  if (/^8\d{10}$/.test(compact)) return `+7${compact.slice(1)}`;
  if (/^7\d{10}$/.test(compact)) return `+${compact}`;
  if (/^\d{10}$/.test(compact)) return `+7${compact}`;
  return compact;
};

export const phoneNumberSchema = z
  .string()
  .trim()
  .transform(toRussianE164)
  .pipe(z.string().regex(/^\+7\d{10}$/, 'Enter a Russian number, e.g. +7 916 123-45-67'));
export type PhoneNumber = z.infer<typeof phoneNumberSchema>;

export const telegramHandleSchema = z
  .string()
  .trim()
  .transform((value) => value.replace(/^(https?:\/\/)?(t\.me\/)?@?/i, '').toLowerCase())
  .pipe(
    z
      .string()
      .regex(
        /^[a-z][a-z0-9_]{3,30}[a-z0-9]$/,
        'A Telegram username is 5-32 characters, starts with a letter, and uses only letters, numbers and underscores',
      ),
  );

export const emailSchema = z
  .string()
  .trim()
  .max(254)
  .transform((value) => value.toLowerCase())
  .pipe(z.email('Enter a valid email address'));

export const contactMessageIdSchema = z.uuid().brand<'ContactMessageId'>();
export type ContactMessageId = z.infer<typeof contactMessageIdSchema>;

export const CONTACT_KINDS = ['general', 'custom_order'] as const;
export const contactKindSchema = z.enum(CONTACT_KINDS);
export type ContactKind = z.infer<typeof contactKindSchema>;

export const createContactMessageSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: emailSchema,
  phone: phoneNumberSchema.optional(),
  telegram: telegramHandleSchema.optional(),
  kind: contactKindSchema.optional(),
  language: languageSchema.optional(),
  message: z.string().trim().min(10, 'Tell us a bit more (at least 10 characters)').max(2000),
});
export type CreateContactMessagePayload = z.infer<typeof createContactMessageSchema>;

export const contactMessageSchema = z.object({
  id: contactMessageIdSchema,
  name: z.string().min(1),
  email: emailSchema,
  phone: z.string().nullable(),
  telegram: z.string().nullable(),
  kind: contactKindSchema,
  language: languageSchema,
  message: z.string().min(1),
  createdAt: z.iso.datetime(),
});
export type ContactMessage = z.infer<typeof contactMessageSchema>;
