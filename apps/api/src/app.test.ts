import { describe, expect, it } from 'bun:test';
import { app } from './app';

describe('GET /health', () => {
  it('answers 200 with status ok', async () => {
    const response = await app.handle(new Request('http://localhost/health'));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: 'ok' });
  });
});

describe('unknown route', () => {
  it('answers 404 with the shared error shape', async () => {
    const response = await app.handle(new Request('http://localhost/nope'));

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ code: 'NOT_FOUND', message: 'Route not found.' });
  });
});
