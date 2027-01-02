import { Elysia } from 'elysia';
import { z } from 'zod';
import { apiErrorSchema, customerOrderSchema } from '@pottery/shared';
import {
  extractBearerToken,
  getCustomerOrderByAccessToken,
} from '../services/order/order-access.service';
import {
  getCustomerOrderByRecoverySession,
  listOrdersByRecoverySession,
} from '../services/order/order-recovery.service';

export const myOrderRoutes = new Elysia({ prefix: '/my-orders' })
  .get(
    '/',
    async ({ request, set }) => {
      set.headers['cache-control'] = 'no-store';
      const token = extractBearerToken(request.headers.get('authorization'));
      return listOrdersByRecoverySession(token);
    },
    {
      response: {
        200: customerOrderSchema.array(),
        401: apiErrorSchema,
      },
    },
  )
  .get(
    '/:orderCode',
    async ({ params, request, set }) => {
      set.headers['cache-control'] = 'no-store';
      const token = extractBearerToken(request.headers.get('authorization'));
      const fromSession = await getCustomerOrderByRecoverySession(params.orderCode, token);
      if (fromSession !== null) return fromSession;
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
  );
