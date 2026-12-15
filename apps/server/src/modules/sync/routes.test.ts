import { describe, expect, it } from 'vitest';
import type {
  EntitlementOverride,
  SyncPullResponse,
  SyncPushResponse,
} from '@avuny/workout-contracts';
import { createDeps } from '../../deps';
import { createApp } from '../../index';
import {
  ENTITLEMENTS_SEED_PLANS,
  InMemoryEntitlementsRepository,
} from '../entitlements/repository';
import { createEntitlementsService } from '../entitlements/service';
import { InMemorySyncRepository } from './repository';
import { createSyncService } from './service';

const TOKEN = 'stub-session';
const AUTH = 'Bearer ' + TOKEN;
const USER_ID = '44444444-4444-4444-8444-444444444444';

/** App with a stub session: the stub token is USER_ID, anything else invalid. */
function app(overrides: EntitlementOverride[] = []) {
  const deps = createDeps({ APP_ENV: 'test' });
  // Rebind entitlements+sync over the seeded plans with the given
  // overrides, keeping the real service wiring under test.
  const entitlements = createEntitlementsService({
    repository: new InMemoryEntitlementsRepository(undefined, overrides),
  });
  return createApp({
    ...deps,
    entitlements,
    sync: createSyncService({
      repository: new InMemorySyncRepository(),
      entitlements,
    }),
    authService: {
      ...deps.authService,
      authenticate: async (token: string) =>
        token === TOKEN
          ? ({
              user: { id: USER_ID },
              session: {},
              permissions: [],
            } as never)
          : null,
    },
  });
}

const proOverride = (): EntitlementOverride => ({
  id: '33333333-3333-4333-8333-333333333333',
  createdAt: '2026-12-10T00:00:00.000Z',
  updatedAt: '2026-12-10T00:00:00.000Z',
  deletedAt: null,
  userId: USER_ID,
  planId: ENTITLEMENTS_SEED_PLANS[1]!.id,
  limitOverrides: {},
  expiresAt: '2027-01-10T00:00:00.000Z',
  revokedAt: null,
});

const pushBody = {
  changes: [
    {
      table: 'workouts',
      recordId: '11111111-1111-4111-8111-111111111111',
      operation: 'upsert',
      payload: {
        id: '11111111-1111-4111-8111-111111111111',
        owner_user_id: USER_ID,
        title: 'Leg day',
        deleted_at: null,
      },
      idempotencyKey: '22222222-2222-4222-8222-222222222222',
      clientUpdatedAt: '2026-12-15T11:00:00.000Z',
    },
  ],
};

const post = (
  hono: ReturnType<typeof app>,
  path: string,
  body: unknown,
  authorization?: string,
) =>
  hono.request(path, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(authorization ? { authorization } : {}),
    },
    body: JSON.stringify(body),
  });

describe('POST /sync/push + /sync/pull (#16 server slice)', () => {
  it('requires auth: no or invalid token is 401 on both routes', async () => {
    const hono = app();
    for (const authorization of [undefined, 'Bearer ' + 'nope', 'garbage']) {
      for (const path of ['/sync/push', '/sync/pull']) {
        const res = await post(
          hono,
          path,
          path.endsWith('push') ? pushBody : { cursor: null },
          authorization,
        );
        expect(res.status).toBe(401);
        const body = (await res.json()) as { error: { code: string } };
        expect(body.error.code).toBe('UNAUTHORIZED');
      }
    }
  });

  it('free user (no sync feature) gets 403 FEATURE_NOT_ENABLED, nothing stored', async () => {
    const hono = app();
    const push = await post(hono, '/sync/push', pushBody, AUTH);
    expect(push.status).toBe(403);
    expect(
      ((await push.json()) as { error: { code: string } }).error.code,
    ).toBe('FEATURE_NOT_ENABLED');
    const pull = await post(hono, '/sync/pull', { cursor: null }, AUTH);
    expect(pull.status).toBe(403);
  });

  it('rejects an invalid body with 400 VALIDATION', async () => {
    const hono = app([proOverride()]);
    const res = await post(hono, '/sync/push', { changes: [] }, AUTH);
    expect(res.status).toBe(400);
    expect(
      ((await res.json()) as { error: { code: string } }).error.code,
    ).toBe('VALIDATION');
  });
});

describe('sync routes with the sync feature granted', () => {
  it('push then pull round-trips through the real app wiring', async () => {
    const hono = app([proOverride()]);
    const push = await post(hono, '/sync/push', pushBody, AUTH);
    expect(push.status).toBe(200);
    const pushRes = (await push.json()) as SyncPushResponse;
    expect(pushRes.acceptedKeys).toEqual([
      '22222222-2222-4222-8222-222222222222',
    ]);
    expect(pushRes.rejected).toEqual([]);

    // Retry with the same key dedupes at the route level too.
    const retry = await post(hono, '/sync/push', pushBody, AUTH);
    expect(retry.status).toBe(200);

    const pull = await post(hono, '/sync/pull', { cursor: null }, AUTH);
    expect(pull.status).toBe(200);
    const pullRes = (await pull.json()) as SyncPullResponse;
    expect(pullRes.changes).toHaveLength(1);
    expect(pullRes.changes[0]?.payload.title).toBe('Leg day');
    expect(pullRes.nextCursor).toBe(pushRes.cursor);
  });
});
