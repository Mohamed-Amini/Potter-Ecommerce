import { afterEach, beforeEach, describe, expect, it, spyOn } from 'bun:test';
import { app } from '../app';
import { db } from '../db/client';
import { contactMessages } from '../db/schema';
import { resetRateLimits } from '../plugins/rate-limit';
import * as telegramService from '../services/telegram/telegram.service';

let sendTelegramSpy: ReturnType<typeof spyOn<typeof telegramService, 'sendTelegramMessage'>>;

function postContact(payload: Record<string, unknown>, ip = '203.0.113.10') {
  return app.handle(
    new Request('http://localhost/contact-messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-forwarded-for': ip,
      },
      body: JSON.stringify(payload),
    }),
  );
}

beforeEach(async () => {
  resetRateLimits();
  sendTelegramSpy = spyOn(telegramService, 'sendTelegramMessage').mockResolvedValue(undefined);
  await db.delete(contactMessages);
});

afterEach(() => {
  sendTelegramSpy.mockRestore();
});

describe('POST /contact-messages', () => {
  it('saves a custom order enquiry and alerts studio in Russian', async () => {
    const response = await postContact({
      name: 'Alina & Friends',
      email: 'Client@Example.com',
      phone: '8 923 654-60-20',
      telegram: '@clay_lover',
      kind: 'custom_order',
      language: 'en',
      message: 'Looking for six matching speckled dinner plates in sage glaze.',
    });

    const body = (await response.json()) as {
      id: string;
      email: string;
      phone: string | null;
      telegram: string | null;
      kind: string;
      language: string;
    };
    expect(response.status).toBe(201);
    expect(response.headers.get('x-ratelimit-limit')).toBe('5');
    expect(response.headers.get('x-ratelimit-remaining')).toBe('4');
    expect(body).toMatchObject({
      email: 'client@example.com',
      phone: '+79236546020',
      telegram: 'clay_lover',
      kind: 'custom_order',
      language: 'en',
    });
    expect(sendTelegramSpy).toHaveBeenCalledTimes(1);
    const alert = sendTelegramSpy.mock.calls[0]?.[0] ?? '';
    expect(alert).toContain('Индивидуальный заказ');
    expect(alert).toContain('Alina &amp; Friends');
    expect(alert).toContain('Английский (EN)');
  });

  it('defaults kind to general and language to ru when omitted', async () => {
    const response = await postContact({
      name: 'Masha',
      email: 'masha@example.com',
      message: 'Do you ship mugs outside Krasnoyarsk?',
    });

    const body = (await response.json()) as {
      kind: string;
      language: string;
      phone: string | null;
      telegram: string | null;
    };
    expect(response.status).toBe(201);
    expect(body).toMatchObject({
      kind: 'general',
      language: 'ru',
      phone: null,
      telegram: null,
    });
  });

  it('answers 422 when message is too short or fields are invalid', async () => {
    const response = await postContact({
      name: '',
      email: 'not-an-email',
      message: 'short',
    });

    const body = (await response.json()) as { code: string; issues?: { path: string }[] };
    expect(response.status).toBe(422);
    expect(body.code).toBe('VALIDATION_FAILED');
    expect(body.issues?.map((issue) => issue.path)).toEqual(['name', 'email', 'message']);
    expect(sendTelegramSpy).toHaveBeenCalledTimes(0);
  });

  it('enforces per-IP rate limits and answers 429 with Retry-After', async () => {
    const valid = {
      name: 'Masha',
      email: 'masha@example.com',
      message: 'Can I request a speckled teapot for next month?',
    };

    for (let i = 0; i < 5; i++) {
      const res = await postContact(valid, '198.51.100.7');
      expect(res.status).toBe(201);
    }

    const blocked = await postContact(valid, '198.51.100.7');
    const blockedBody = (await blocked.json()) as { code: string; message: string };
    expect(blocked.status).toBe(429);
    expect(blockedBody.code).toBe('RATE_LIMITED');
    expect(Number(blocked.headers.get('retry-after'))).toBeGreaterThan(0);
    expect(blocked.headers.get('x-ratelimit-remaining')).toBe('0');

    const otherIp = await postContact(valid, '198.51.100.8');
    expect(otherIp.status).toBe(201);
  });
});

describe('POST /order-requests rate limiting', () => {
  it('answers 429 after 10 requests from the same IP', async () => {
    for (let i = 0; i < 10; i++) {
      const res = await app.handle(
        new Request('http://localhost/order-requests', {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'x-forwarded-for': '198.51.100.99',
          },
          body: JSON.stringify({}),
        }),
      );
      expect(res.status).toBe(422);
    }

    const blocked = await app.handle(
      new Request('http://localhost/order-requests', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-forwarded-for': '198.51.100.99',
        },
        body: JSON.stringify({}),
      }),
    );
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get('retry-after'))).toBeGreaterThan(0);
    expect(await blocked.json()).toMatchObject({ code: 'RATE_LIMITED' });
  });
});
