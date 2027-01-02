import { Elysia } from 'elysia';
import { z } from 'zod';
import { apiErrorSchema, customerOrderSchema } from '@pottery/shared';
import {
  extractBearerToken,
  getCustomerOrderByAccessToken,
} from '../services/order/order-access.service';

export const myOrderRoutes = new Elysia({ prefix: '/my-orders' }).get(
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
);
