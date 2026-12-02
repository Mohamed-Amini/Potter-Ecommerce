import { describe, expect, it } from 'bun:test';
import { app } from '../app';

describe('POST /order-requests', () => {
  it('answers 422 when the email is longer than its column', async () => {
    const response = await app.handle(
      new Request('http://localhost/order-requests', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          customerName: 'Masha',
          customerEmail: `${'m'.repeat(243)}@example.com`,
          customerPhone: '+79236546020',
          items: [{ productId: crypto.randomUUID(), quantity: 1 }],
        }),
      }),
    );

    const body = (await response.json()) as { issues?: { path: string; message: string }[] };
    expect(response.status).toBe(422);
    expect(body.issues?.map((issue) => issue.path)).toEqual(['customerEmail']);
    expect(body.issues?.[0]?.message).toContain('254');
  });
});
