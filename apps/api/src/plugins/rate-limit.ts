import { Elysia } from 'elysia';
import { RateLimitedError } from '../errors';

interface Bucket {
  count: number;
  resetAt: number;
}

export interface RateLimitConfig {
  name: string;
  maxRequests: number;
  windowMs: number;
  keyFn?: (request: Request) => string;
}

const stores = new Map<string, Map<string, Bucket>>();

export function extractClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  return 'local';
}

export function resetRateLimits(): void {
  for (const store of stores.values()) {
    store.clear();
  }
}

export function createRateLimiter(config: RateLimitConfig) {
  const store = new Map<string, Bucket>();
  stores.set(config.name, store);

  return new Elysia({ name: `rate-limit:${config.name}` }).onTransform(
    { as: 'scoped' },
    ({ request, set }) => {
      const now = Date.now();
      const key = config.keyFn ? config.keyFn(request) : extractClientIp(request);
      const existing = store.get(key);

      let bucket: Bucket;
      if (!existing || existing.resetAt <= now) {
        bucket = { count: 1, resetAt: now + config.windowMs };
        store.set(key, bucket);
      } else {
        bucket = existing;
        bucket.count += 1;
      }

      const remaining = Math.max(0, config.maxRequests - bucket.count);
      const resetEpochSeconds = Math.ceil(bucket.resetAt / 1000);
      set.headers['x-ratelimit-limit'] = String(config.maxRequests);
      set.headers['x-ratelimit-remaining'] = String(remaining);
      set.headers['x-ratelimit-reset'] = String(resetEpochSeconds);

      if (bucket.count > config.maxRequests) {
        const retryAfterSeconds = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
        throw new RateLimitedError(retryAfterSeconds);
      }
    },
  );
}
