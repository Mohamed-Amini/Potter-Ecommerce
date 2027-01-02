import { describe, expect, it } from 'bun:test';
import { app } from '../app';
import { env } from '../config/env';

function send(method: 'POST' | 'PATCH', path: string, body: unknown): Promise<Response> {
  return app.handle(
    new Request(`http://localhost${path}`, {
      method,
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${env.STUDIO_API_TOKEN}`,
      },
      body: JSON.stringify(body),
    }),
  );
}

function newProduct(overrides: Record<string, unknown>): Record<string, unknown> {
  return {
    categoryId: crypto.randomUUID(),
    slug: 'mug',
    name: 'Mug',
    description: '',
    material: 'Stoneware',
    sizeLabel: '300 ml',
    priceMinor: 160_000,
    currency: 'RUB',
    stockCount: 1,
    images: ['https://example.com/mug.jpg'],
    ...overrides,
  };
}

async function failedFields(response: Response): Promise<string[]> {
  const body = (await response.json()) as { issues?: { path: string }[] };
  return (body.issues ?? []).map((issue) => issue.path);
}

describe('POST /products', () => {
  it.each([
    ['name', 'x'.repeat(51)],
    ['material', 'x'.repeat(51)],
    ['sizeLabel', 'x'.repeat(51)],
    ['slug', 'x'.repeat(201)],
  ])('answers 422 when %s is longer than its column', async (field, value) => {
    const response = await send('POST', '/products', newProduct({ [field]: value }));

    expect(response.status).toBe(422);
    expect(await failedFields(response)).toEqual([field]);
  });

  it.each(['priceMinor', 'stockCount'])(
    'answers 422 when %s does not fit an integer column',
    async (field) => {
      const response = await send('POST', '/products', newProduct({ [field]: 2_147_483_648 }));

      expect(response.status).toBe(422);
      expect(await failedFields(response)).toEqual([field]);
    },
  );
});

describe('PATCH /products/:id', () => {
  it('answers 422 when the new name is longer than its column', async () => {
    const response = await send('PATCH', `/products/${crypto.randomUUID()}`, {
      name: 'x'.repeat(51),
    });

    expect(response.status).toBe(422);
    expect(await failedFields(response)).toEqual(['name']);
  });
});
