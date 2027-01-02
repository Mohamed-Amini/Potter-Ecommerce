import { beforeEach, describe, expect, it } from 'bun:test';
import { productIdSchema } from '@pottery/shared';
import { app } from '../app';
import { env } from '../config/env';
import { db } from '../db/client';
import { categories, orderRequests, products } from '../db/schema';
import { createOrderRequest } from '../services/order/order.service';

const authHeader = { authorization: `Bearer ${env.STUDIO_API_TOKEN}` };
let orderId: string;

beforeEach(async () => {
  await db.delete(orderRequests);
  await db.delete(products);
  await db.delete(categories);

  const [category] = await db.insert(categories).values({ slug: 'mugs', name: 'Mugs' }).returning();
  if (!category) throw new Error('category insert returned no row');
  const [product] = await db
    .insert(products)
    .values({
      categoryId: category.id,
      slug: 'mug',
      name: 'Mug',
      description: 'Handmade',
      material: 'Stoneware',
      sizeLabel: '320 ml',
      priceMinor: 240_000,
      stockCount: 4,
      images: ['https://example.com/mug.jpg'],
    })
    .returning();
  if (!product) throw new Error('product insert returned no row');

  const { order } = await createOrderRequest({
    customerName: 'Masha',
    customerEmail: 'masha@example.com',
    customerPhone: '+79236546020',
    items: [{ productId: productIdSchema.parse(product.id), quantity: 1 }],
  });
  orderId = order.id;
});

describe('admin order management routes', () => {
  it('blocks unauthenticated access to order details and status changes', async () => {
    const getRes = await app.handle(new Request(`http://localhost/admin/orders/${orderId}`));
    expect(getRes.status).toBe(401);

    const patchRes = await app.handle(
      new Request(`http://localhost/admin/orders/${orderId}/status`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ status: 'paid' }),
      }),
    );
    expect(patchRes.status).toBe(401);
  });

  it('returns protected order details and updates status via PATCH', async () => {
    const detail = await app.handle(
      new Request(`http://localhost/admin/orders/${orderId}`, { headers: authHeader }),
    );
    expect(detail.status).toBe(200);
    expect(await detail.json()).toMatchObject({ id: orderId, status: 'awaiting_payment' });

    const paid = await app.handle(
      new Request(`http://localhost/admin/orders/${orderId}/status`, {
        method: 'PATCH',
        headers: { ...authHeader, 'content-type': 'application/json' },
        body: JSON.stringify({ status: 'paid' }),
      }),
    );
    expect(paid.status).toBe(200);
    expect(await paid.json()).toMatchObject({ id: orderId, status: 'paid' });

    const invalid = await app.handle(
      new Request(`http://localhost/admin/orders/${orderId}/status`, {
        method: 'PATCH',
        headers: { ...authHeader, 'content-type': 'application/json' },
        body: JSON.stringify({ status: 'collected' }),
      }),
    );
    expect(invalid.status).toBe(409);
  });
});
