import { timingSafeEqual } from 'node:crypto';
import { Elysia } from 'elysia';
import { env } from '../config/env';
import { UnauthorizedError } from '../errors';

function sha256Bytes(value: string): Buffer {
  return Buffer.from(new Bun.CryptoHasher('sha256').update(value).digest());
}

export function assertStudioAuthorized(authorizationHeader: string | null | undefined): void {
  if (!authorizationHeader) {
    throw new UnauthorizedError();
  }
  const match = /^Bearer\s+(\S+)$/i.exec(authorizationHeader.trim());
  if (!match?.[1]) {
    throw new UnauthorizedError();
  }
  const expected = sha256Bytes(env.STUDIO_API_TOKEN);
  const actual = sha256Bytes(match[1]);
  if (!timingSafeEqual(expected, actual)) {
    throw new UnauthorizedError();
  }
}

export const studioAuthGuard = new Elysia({ name: 'studio-auth-guard' }).onTransform(
  { as: 'scoped' },
  ({ request }) => {
    assertStudioAuthorized(request.headers.get('authorization'));
  },
);
