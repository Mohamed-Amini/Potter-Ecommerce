import { describe, expect, it } from 'bun:test';
import { app } from '../app';

describe('POST /categories', () => {
  it('answers 422 when the slug is longer than its column', async () => {
    const response = await app.handle(
      new Request('http://localhost/categories', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ slug: 'x'.repeat(201), name: 'Mugs' }),
      }),
    );

    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({ issues: [{ path: 'slug' }] });
  });
});
