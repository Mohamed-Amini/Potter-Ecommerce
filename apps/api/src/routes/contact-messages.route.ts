import { Elysia } from 'elysia';
import {
  apiErrorSchema,
  contactMessageSchema,
  createContactMessageSchema,
  DEFAULT_LANGUAGE,
} from '@pottery/shared';
import { db } from '../db/client';
import { contactMessages } from '../db/schema';
import { createRateLimiter } from '../plugins/rate-limit';
import { formatContactMessage } from '../services/telegram/contact-message';
import { sendTelegramMessage } from '../services/telegram/telegram.service';

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;

const contactRateLimiter = createRateLimiter({
  name: 'contact-messages',
  maxRequests: 5,
  windowMs: FIFTEEN_MINUTES_MS,
});

export const contactMessagesRoutes = new Elysia({ prefix: '/contact-messages' })
  .use(contactRateLimiter)
  .post(
    '/',
    async ({ body, status }) => {
      const [saved] = await db
        .insert(contactMessages)
        .values({
          name: body.name,
          email: body.email,
          phone: body.phone ?? null,
          telegram: body.telegram ?? null,
          kind: body.kind ?? 'general',
          language: body.language ?? DEFAULT_LANGUAGE,
          message: body.message,
        })
        .returning();

      if (!saved) {
        throw new Error('Contact message insert returned no rows');
      }

      sendTelegramMessage(formatContactMessage(saved)).catch((error: unknown) => {
        console.error('Telegram contact notification failed', error);
      });

      return status(
        201,
        contactMessageSchema.parse({
          id: saved.id,
          name: saved.name,
          email: saved.email,
          phone: saved.phone,
          telegram: saved.telegram,
          kind: saved.kind,
          language: saved.language,
          message: saved.message,
          createdAt: saved.createdAt.toISOString(),
        }),
      );
    },
    {
      body: createContactMessageSchema,
      response: {
        201: contactMessageSchema,
        422: apiErrorSchema,
        429: apiErrorSchema,
      },
    },
  );
