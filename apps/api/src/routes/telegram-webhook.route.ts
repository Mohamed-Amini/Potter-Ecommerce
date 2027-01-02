import { Elysia } from 'elysia';
import { z } from 'zod';
import { apiErrorSchema } from '@pottery/shared';
import {
  assertTelegramWebhookSecret,
  handleTelegramWebhookUpdate,
} from '../services/telegram/customer-tracking.service';

const telegramWebhookSchema = z.object({
  message: z
    .object({
      chat: z.object({ id: z.number().int() }),
      text: z.string().optional(),
    })
    .optional(),
});

export const telegramWebhookRoutes = new Elysia({ prefix: '/telegram' }).post(
  '/webhook',
  async ({ body, request }) => {
    assertTelegramWebhookSecret(request.headers.get('x-telegram-bot-api-secret-token'));
    return handleTelegramWebhookUpdate(body);
  },
  {
    body: telegramWebhookSchema,
    response: {
      200: z.object({
        action: z.enum([
          'ignored',
          'linked',
          'already_linked',
          'expired_or_invalid',
          'status_returned',
          'no_order',
        ]),
        orderCode: z.string().optional(),
      }),
      401: apiErrorSchema,
      422: apiErrorSchema,
    },
  },
);
