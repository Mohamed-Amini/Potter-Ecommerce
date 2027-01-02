import { Elysia } from 'elysia';
import { z } from 'zod';
import {
  adminOrderSchema,
  apiErrorSchema,
  orderStatusSchema,
  revokeOrderAccessResponseSchema,
  updateOrderStatusSchema,
} from '@pottery/shared';
import { studioAuthGuard } from '../plugins/studio-auth';
import {
  getAdminOrderById,
  listAdminOrders,
  updateOrderStatus,
} from '../services/order/admin-order.service';
import { revokeOrderAccessTokens } from '../services/order/order-access.service';

export const adminOrdersRoutes = new Elysia({ prefix: '/admin/orders' })
  .use(studioAuthGuard)
  .get('/', async ({ query }) => listAdminOrders(query.status), {
    query: z.object({
      status: orderStatusSchema.optional(),
    }),
    response: {
      200: adminOrderSchema.array(),
      401: apiErrorSchema,
      422: apiErrorSchema,
    },
  })
  .get('/:id', async ({ params }) => getAdminOrderById(params.id), {
    params: z.object({ id: z.uuid() }),
    response: {
      200: adminOrderSchema,
      401: apiErrorSchema,
      404: apiErrorSchema,
      422: apiErrorSchema,
    },
  })
  .patch('/:id/status', async ({ params, body }) => updateOrderStatus(params.id, body), {
    params: z.object({ id: z.uuid() }),
    body: updateOrderStatusSchema,
    response: {
      200: adminOrderSchema,
      401: apiErrorSchema,
      404: apiErrorSchema,
      409: apiErrorSchema,
      422: apiErrorSchema,
    },
  })
  .post(
    '/:id/access-tokens/revoke',
    async ({ params }) => ({ revokedCount: await revokeOrderAccessTokens(params.id) }),
    {
      params: z.object({ id: z.uuid() }),
      response: {
        200: revokeOrderAccessResponseSchema,
        401: apiErrorSchema,
        404: apiErrorSchema,
        422: apiErrorSchema,
      },
    },
  );
