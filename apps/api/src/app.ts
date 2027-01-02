import { Elysia } from 'elysia';
import { cors } from '@elysiajs/cors';
import { swagger } from '@elysiajs/swagger';
import { env } from './config/env';
import { categoriesRoutes } from './routes/categories.route';
import { productsRoutes } from './routes/products.route';
import { errorHandler } from './plugins/error-handler';
import { orderRequestRoute } from './routes/order-requests.route';
import { adminOrdersRoutes } from './routes/admin-orders.route';
import { myOrderRoutes } from './routes/my-order.route';
import { telegramWebhookRoutes } from './routes/telegram-webhook.route';

export const app = new Elysia()
  .use(errorHandler)
  .use(cors({ origin: env.CORS_ORIGIN }))
  .use(swagger({ path: '/docs' }))
  .get('/health', () => ({ status: 'ok' as const }))
  .use(categoriesRoutes)
  .use(productsRoutes)
  .use(orderRequestRoute)
  .use(adminOrdersRoutes)
  .use(myOrderRoutes)
  .use(telegramWebhookRoutes);
