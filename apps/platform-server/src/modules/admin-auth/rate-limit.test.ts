import { Hono } from 'hono';
import { describe, expect, it } from 'vitest';
import { adminAuthRoutes } from './routes';
import { registerRoutes, type AuthVariables } from '../../route-builder';
import { InMemoryAdminSignInRateLimiter, clientKeyOf } from './rate-limit';
import { createApp } from '../../index';
import type { Deps } from '../../deps';
import { InMemoryAdminAuthRepository } from './repository';
import { createAdminAuthService } from './service';
import { createAuditLog } from '../audit/log';
import { createPlanService } from '../plans/service';
import { createOverrideService } from '../overrides/service';
import {
  CATALOG_SEED,
  CATALOG_SEED_VERSION,
  InMemoryCatalogRepository,
  createCatalogService,
} from '@avuny/workout-catalog';
import { InMemorySlideImageStorage, InMemorySlideRepository, createSlideService } from '@avuny/workout-slides';

const SEED = { email: 'admin@example.com', password: 'correct horse battery' };

function deps(): Deps {
  const adminAuthRepository = new InMemoryAdminAuthRepository();
  return {
    appEnv: 'development',
    adminAuthRepository,
    audit: createAuditLog(),
    plans: createPlanService(),
    overrides: createOverrideService({ plans: createPlanService() }),
    adminAuth: createAdminAuthService({ repository: adminAuthRepository }),
    slides: createSlideService({
      repository: new InMemorySlideRepository(),
      storage: new InMemorySlideImageStorage(),
    }),
    catalog: createCatalogService({
      repository: new InMemoryCatalogRepository(CATALOG_SEED, CATALOG_SEED_VERSION),
    }),
  };
}

function attempt(app: ReturnType<typeof createApp>, email: string, password: string, client: string | null) {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (client) headers['cf-connecting-ip'] = client;
  return app.request('/admin/auth/sign-in', {
    method: 'POST',
    headers,
    body: JSON.stringify({ email, password }),
  });
}

describe('clientKeyOf', () => {
  it('prefers the Cloudflare client address and falls back to the first forwarded hop', () => {
    expect(clientKeyOf(new Headers({ 'cf-connecting-ip': '203.0.113.9' }))).toBe('203.0.113.9');
    expect(clientKeyOf(new Headers({ 'x-forwarded-for': '198.51.100.4, 10.0.0.1' }))).toBe('198.51.100.4');
    expect(clientKeyOf(new Headers())).toBeNull();
  });
});

describe('admin sign-in rate limiting through the routes', () => {
  it('blocks a client after ten failures and answers 429 with Retry-After', async () => {
    const app = createApp(deps());
    for (let attemptNumber = 0; attemptNumber < 10; attemptNumber += 1) {
      const res = await attempt(app, SEED.email, 'wrong-password', '203.0.113.9');
      expect(res.status).toBe(401);
    }
    const blocked = await attempt(app, SEED.email, SEED.password, '203.0.113.9');
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get('retry-after'))).toBeGreaterThan(0);
    expect(((await blocked.json()) as { error: { code: string } }).error.code).toBe('RATE_LIMITED');
  });

  it('is not bypassed by rotating the email, because the counter is the client', async () => {
    const app = createApp(deps());
    for (let attemptNumber = 0; attemptNumber < 10; attemptNumber += 1) {
      await attempt(app, `guess-${attemptNumber}@example.com`, 'wrong-password', '203.0.113.9');
    }
    const blocked = await attempt(app, SEED.email, SEED.password, '203.0.113.9');
    expect(blocked.status).toBe(429);
  });

  it('does not let one client lock the account out for another client', async () => {
    const d = deps();
    await d.adminAuth.seed(SEED);
    const app = createApp(d);
    for (let attemptNumber = 0; attemptNumber < 10; attemptNumber += 1) {
      await attempt(app, SEED.email, 'wrong-password', '203.0.113.9');
    }
    // A different client, including the real admin, is unaffected.
    const other = await attempt(app, SEED.email, SEED.password, '198.51.100.4');
    expect(other.status).toBe(200);
  });

  it('clears the counter on a successful sign-in', async () => {
    const d = deps();
    await d.adminAuth.seed(SEED);
    const app = createApp(d);
    for (let attemptNumber = 0; attemptNumber < 9; attemptNumber += 1) {
      await attempt(app, SEED.email, 'wrong-password', '203.0.113.9');
    }
    expect((await attempt(app, SEED.email, SEED.password, '203.0.113.9')).status).toBe(200);
    for (let attemptNumber = 0; attemptNumber < 9; attemptNumber += 1) {
      const res = await attempt(app, SEED.email, 'wrong-password', '203.0.113.9');
      expect(res.status).toBe(401);
    }
  });

  it('counts an unidentified request under a shared key in a deployed environment, and warns', async () => {
    const d = deps();
    await d.adminAuth.seed(SEED);
    const warnings: string[] = [];
    const hono = new Hono<{ Variables: AuthVariables }>();
    registerRoutes(
      hono,
      adminAuthRoutes(d.adminAuth, {
        limiter: new InMemoryAdminSignInRateLimiter(2, 60_000),
        requireClientIdentity: true,
        warn: (message) => warnings.push(message),
      }),
    );
    const post = (password: string) =>
      hono.request('/admin/auth/sign-in', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: SEED.email, password }),
      });
    expect((await post('wrong-password')).status).toBe(401);
    expect((await post('wrong-password')).status).toBe(401);
    expect((await post(SEED.password)).status).toBe(429);
    expect(warnings[0]).toContain('cf-connecting-ip');
  });

  it('stays unlimited without a client identity in a local run', async () => {
    const app = createApp(deps());
    for (let attemptNumber = 0; attemptNumber < 12; attemptNumber += 1) {
      const res = await attempt(app, SEED.email, 'wrong-password', null);
      expect(res.status).toBe(401);
    }
  });
});

describe('InMemoryAdminSignInRateLimiter', () => {
  it('counts only inside the window and reports the retry delay', () => {
    const limiter = new InMemoryAdminSignInRateLimiter(2, 60_000);
    const start = new Date('2026-12-11T20:00:00.000Z');
    limiter.recordFailure('client', start);
    limiter.recordFailure('client', new Date(start.getTime() + 1000));
    expect(limiter.isLimited('client', new Date(start.getTime() + 2000))).toBe(true);
    expect(limiter.retryAfterSeconds('client', new Date(start.getTime() + 2000))).toBe(58);
    expect(limiter.isLimited('client', new Date(start.getTime() + 61_000))).toBe(false);
  });
});
