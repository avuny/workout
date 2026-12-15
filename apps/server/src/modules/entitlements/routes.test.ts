import { describe, expect, it } from 'vitest';
import type { EntitlementOverride, Entitlements } from '@avuny/workout-contracts';
import { createDeps } from '../../deps';
import { createApp } from '../../index';
import {
  ENTITLEMENTS_SEED_PLANS,
  InMemoryEntitlementsRepository,
} from './repository';
import { createEntitlementsService, type EntitlementsService } from './service';

const USER_ID = '44444444-4444-4444-8444-444444444444';
const NOW = new Date('2026-12-15T12:00:00.000Z');

function service(overrides: EntitlementOverride[] = []): EntitlementsService {
  return createEntitlementsService({
    repository: new InMemoryEntitlementsRepository(undefined, overrides),
    now: () => NOW,
  });
}

/** App with a stub session: token `good` is USER_ID, anything else invalid. */
function app(entitlements: EntitlementsService) {
  const deps = createDeps({ APP_ENV: 'test' });
  return createApp({
    ...deps,
    entitlements,
    authService: {
      ...deps.authService,
      authenticate: async (token: string) =>
        token === 'good'
          ? ({
              user: { id: USER_ID },
              session: {},
              permissions: [],
            } as never)
          : null,
    },
  });
}

const proOverride = (patch: Partial<EntitlementOverride> = {}): EntitlementOverride => ({
  id: '33333333-3333-4333-8333-333333333333',
  createdAt: '2026-12-10T00:00:00.000Z',
  updatedAt: '2026-12-10T00:00:00.000Z',
  deletedAt: null,
  userId: USER_ID,
  planId: ENTITLEMENTS_SEED_PLANS[1]!.id,
  limitOverrides: {},
  expiresAt: '2027-01-10T00:00:00.000Z',
  revokedAt: null,
  ...patch,
});

describe('GET /entitlements', () => {
  it('guest (no header) gets the seeded Free default', async () => {
    const res = await app(service()).request('/entitlements');
    expect(res.status).toBe(200);
    const body = (await res.json()) as Entitlements;
    expect(body.source).toBe('guest');
    expect(body.plan).toBe('free');
    expect(body.features).toEqual([]);
    expect(body.limits).toEqual({
      'max-templates': 3,
      'max-exercises-per-workout': 10,
      'max-custom-exercises': 5,
    });
    expect(body.version).toBe(1);
    expect(body.expiresAt).toBeNull();
    expect(res.headers.get('etag')).toBeTruthy();
    expect(res.headers.get('cache-control')).toContain('private');
  });

  it('invalid token is 401, never silently guest', async () => {
    const hono = app(service());
    for (const authorization of ['Bearer nope', 'Bearer ', 'garbage']) {
      const res = await hono.request('/entitlements', { headers: { authorization } });
      expect(res.status).toBe(401);
      const body = (await res.json()) as { error: { code: string } };
      expect(body.error.code).toBe('UNAUTHORIZED');
    }
  });

  it('signed-in without an override gets the default plan', async () => {
    const res = await app(service()).request('/entitlements', {
      headers: { authorization: 'Bearer good' },
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as Entitlements;
    expect(body.source).toBe('default');
    expect(body.limits['max-templates']).toBe(3);
  });

  it('active override grants Pro (all features, null limits); expired does not', async () => {
    const headers = { authorization: 'Bearer good' };
    const res = await app(service([proOverride()])).request('/entitlements', { headers });
    const body = (await res.json()) as Entitlements;
    expect(body.source).toBe('override');
    expect(body.plan).toBe('pro');
    expect(body.features).toEqual(['sync', 'charts', 'ai-plan']);
    expect(body.limits['max-templates']).toBeNull();
    expect(body.expiresAt).toBe('2027-01-10T00:00:00.000Z');

    const expired = await app(
      service([proOverride({ expiresAt: '2026-12-15T11:59:59.000Z' })]),
    ).request('/entitlements', { headers });
    expect(((await expired.json()) as Entitlements).source).toBe('default');
  });

  it("another user's override does not leak", async () => {
    const res = await app(
      service([proOverride({ userId: '99999999-9999-4999-8999-999999999999' })]),
    ).request('/entitlements', { headers: { authorization: 'Bearer good' } });
    expect(((await res.json()) as Entitlements).source).toBe('default');
  });

  it('ETag round-trip gives 304; a different payload misses', async () => {
    const hono = app(service());
    const first = await hono.request('/entitlements');
    const etag = first.headers.get('etag')!;
    const cached = await hono.request('/entitlements', {
      headers: { 'if-none-match': etag },
    });
    expect(cached.status).toBe(304);
    // Signed-in default differs from guest (source), so the guest ETag misses.
    const signedIn = await hono.request('/entitlements', {
      headers: { authorization: 'Bearer good', 'if-none-match': etag },
    });
    expect(signedIn.status).toBe(200);
    expect(signedIn.headers.get('etag')).not.toBe(etag);
  });
});
