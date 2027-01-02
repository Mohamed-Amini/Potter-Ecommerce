import { beforeEach, describe, expect, it } from 'bun:test';
import { app } from '../app';
import { env } from '../config/env';
import { db } from '../db/client';
import { categories, orderRequests, products } from '../db/schema';

const studioHeaders = {
  authorization: `Bearer ${env.STUDIO_API_TOKEN}`,
  'content-type': 'application/json',
};

let categoryId: string;
let productId: string;

beforeEach(async () => {
  await db.delete(orderRequests);
  await db.delete(products);
  await db.delete(categories);

  const [category] = await db.insert(categories).values({ slug: 'mugs', name: 'Mugs' }).returning();
  if (!category) throw new Error('category insert returned no row');
  categoryId = category.id;

  const [product] = await db
    .insert(products)
    .values({
      categoryId,
      slug: 'speckled-mug',
      name: 'Speckled Mug',
      description: 'Handmade',
      material: 'Stoneware',
      sizeLabel: '320 ml',
      priceMinor: 240_000,
      stockCount: 3,
      images: ['https://example.com/mug.jpg'],
    })
    .returning();
  if (!product) throw new Error('product insert returned no row');
  productId = product.id;
});

describe('studio access control', () => {
  it('keeps catalog reads public without authentication', async () => {
    const categoriesRes = await app.handle(new Request('http://localhost/categories'));
    expect(categoriesRes.status).toBe(200);

    const productsRes = await app.handle(new Request('http://localhost/products'));
    expect(productsRes.status).toBe(200);

    const singleRes = await app.handle(new Request(`http://localhost/products/${productId}`));
    expect(singleRes.status).toBe(200);
  });

  it.each([
    ['POST', '/categories'],
    ['POST', '/products'],
    ['PATCH', '/products/00000000-0000-4000-8000-000000000001'],
    ['DELETE', '/products/00000000-0000-4000-8000-000000000001'],
    ['GET', '/admin/orders'],
  ])(
    'answers 401 on %s %s when unauthenticated or using wrong credentials',
    async (method, path) => {
      const badAuthHeaders = [
        {},
        { authorization: 'Basic dXNlcjpwYXNz' },
        { authorization: 'Bearer ' },
        { authorization: 'Bearer wrong-token-value-123456' },
      ];

      for (const authHeader of badAuthHeaders) {
        const response = await app.handle(
          new Request(`http://localhost${path}`, {
            method,
            headers: { 'content-type': 'application/json', ...authHeader },
            ...(method === 'POST' || method === 'PATCH' ? { body: '{}' } : {}),
          }),
        );
        expect(response.status).toBe(401);
        expect(response.headers.get('www-authenticate')).toContain('Bearer');
        expect(await response.json()).toMatchObject({ code: 'UNAUTHORIZED' });
      }
    },
  );

  it('allows authorized studio requests for catalog writes and order administration', async () => {
    const createCategory = await app.handle(
      new Request('http://localhost/categories', {
        method: 'POST',
        headers: studioHeaders,
        body: JSON.stringify({ slug: 'vases', name: 'Vases' }),
      }),
    );
    expect(createCategory.status).toBe(201);

    const patchProduct = await app.handle(
      new Request(`http://localhost/products/${productId}`, {
        method: 'PATCH',
        headers: studioHeaders,
        body: JSON.stringify({ name: 'Updated Mug' }),
      }),
    );
    expect(patchProduct.status).toBe(200);

    const adminOrders = await app.handle(
      new Request('http://localhost/admin/orders', {
        method: 'GET',
        headers: { authorization: `Bearer ${env.STUDIO_API_TOKEN}` },
      }),
    );
    expect(adminOrders.status).toBe(200);
    expect(await adminOrders.json()).toEqual([]);

    const deleteProduct = await app.handle(
      new Request(`http://localhost/products/${productId}`, {
        method: 'DELETE',
        headers: { authorization: `Bearer ${env.STUDIO_API_TOKEN}` },
      }),
    );
    expect(deleteProduct.status).toBe(204);
  });
});
