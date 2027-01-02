import { Elysia } from 'elysia';
import { z } from 'zod';
import { apiErrorSchema, customerOrderSchema, telegramTrackingLinkSchema } from '@pottery/shared';
import {
  extractBearerToken,
  getCustomerOrderByAccessToken,
} from '../services/order/order-access.service';
import { createTelegramTrackingLink } from '../services/telegram/customer-tracking.service';

export const myOrderRoutes = new Elysia({ prefix: '/my-orders' })
  .get(
    '/:orderCode',
    async ({ params, request, set }) => {
      set.headers['cache-control'] = 'no-store';
      const token = extractBearerToken(request.headers.get('authorization'));
      return getCustomerOrderByAccessToken(params.orderCode, token);
    },
    {
      params: z.object({ orderCode: z.string().trim().length(6) }),
      response: {
        200: customerOrderSchema,
        404: apiErrorSchema,
        422: apiErrorSchema,
      },
    },
  )
  .post(
    '/:orderCode/telegram-link',
    async ({ params, request, set, status }) => {
      set.headers['cache-control'] = 'no-store';
      const token = extractBearerToken(request.headers.get('authorization'));
      const link = await createTelegramTrackingLink(params.orderCode, token);
      return status(201, link);
    },
    {
      params: z.object({ orderCode: z.string().trim().length(6) }),
      response: {
        201: telegramTrackingLinkSchema,
        404: apiErrorSchema,
        422: apiErrorSchema,
      },
    },
  );
