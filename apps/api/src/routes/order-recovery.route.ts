import { Elysia } from 'elysia';
import {
  apiErrorSchema,
  DEFAULT_LANGUAGE,
  orderLookupSessionSchema,
  requestOrderLookupCodeResponseSchema,
  requestOrderLookupCodeSchema,
  verifyOrderLookupCodeSchema,
} from '@pottery/shared';
import {
  requestOrderLookupCode,
  verifyOrderLookupCode,
} from '../services/order/order-recovery.service';

export const orderRecoveryRoutes = new Elysia({ prefix: '/order-lookup' })
  .post(
    '/request-code',
    async ({ body, status }) => {
      await requestOrderLookupCode(body.email, body.language ?? DEFAULT_LANGUAGE);
      return status(202, {
        message: 'If orders exist for this email, a verification code has been sent.',
      });
    },
    {
      body: requestOrderLookupCodeSchema,
      response: {
        202: requestOrderLookupCodeResponseSchema,
        422: apiErrorSchema,
      },
    },
  )
  .post(
    '/verify-code',
    async ({ body, set, status }) => {
      const session = await verifyOrderLookupCode(body.email, body.code);
      set.headers['cache-control'] = 'no-store';
      return status(200, session);
    },
    {
      body: verifyOrderLookupCodeSchema,
      response: {
        200: orderLookupSessionSchema,
        401: apiErrorSchema,
        422: apiErrorSchema,
      },
    },
  );
