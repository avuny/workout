import type { Entitlements } from '@avuny/workout-contracts';
import { describe, expect, it, vi } from 'vitest';
import type { LocalSession } from '../features/auth';
import type { SyncTransport } from './engine';
import type { OutboxDb } from './outbox';
import { runSyncOnce } from './runner';

// runner.ts production wiring imports expo-sqlite (via db/client),
// secure storage (via features/auth) and the entitlement cache —
// none load under vitest; the injected-deps core under test here
// uses none of them (same mock pattern as auth revalidate tests).
vi.mock('../db/client', () => ({ getLocalSqlite: async () => ({}) }));
vi.mock('../entitlements', () => ({
  loadEffectiveEntitlements: async () => {
    throw new Error('not used in runner core tests');
  },
}));
vi.mock('../features/auth', () => ({
  expoSecureTokenStore: async () => {
    throw new Error('not used in runner core tests');
  },
  loadLocalSession: async () => null,
  refreshSessionToken: async () => null,
}));

/**
 * Production wiring gate (#16 transport swap): guests never reach
 * the engine, a session without the `sync` entitlement feature
 * sends nothing, and an entitled session runs push/pull against
 * the local DB. Engine internals are proven in
 * engine.sqlite.test.ts; this pins the runner's session +
 * entitlement wiring.
 */

const session = { userId: 'user-1' } as LocalSession;

function entitlements(features: Entitlements['features']): Entitlements {
  return {
    plan: 'pro',
    planId: null,
    features,
    limits: {
      'max-templates': null,
      'max-exercises-per-workout': null,
      'max-custom-exercises': null,
    },
    expiresAt: null,
    version: 1,
    issuedAt: '2026-12-16T09:00:00.000Z',
    source: 'default',
  };
}

/** Empty outbox, no pull cursor yet; writes are recorded no-ops. */
function fakeDb(): OutboxDb & { writes: string[] } {
  const writes: string[] = [];
  return {
    writes,
    runAsync: async (sql) => {
      writes.push(sql);
    },
    getAllAsync: async () => [],
    getFirstAsync: async () => ({ pull_cursor: null }) as never,
  };
}

function fakeTransport(): SyncTransport & {
  push: ReturnType<typeof vi.fn>;
  pull: ReturnType<typeof vi.fn>;
} {
  return {
    push: vi.fn(async () => ({
      acceptedKeys: [],
      rejected: [],
      serverTime: '2026-12-16T09:01:00.000Z',
      cursor: 'cursor-1',
    })),
    pull: vi.fn(async () => ({
      changes: [],
      serverTime: '2026-12-16T09:01:00.000Z',
      nextCursor: 'cursor-1',
    })),
  };
}

describe('runSyncOnce (#16 production wiring)', () => {
  it('guest (no session) skips before engine, DB, entitlements, transport', async () => {
    const transport = fakeTransport();
    const loadEntitlements = vi.fn(async () => entitlements(['sync']));
    const result = await runSyncOnce({
      loadSession: async () => null,
      db: fakeDb(),
      transport,
      loadEntitlements,
    });
    expect(result).toEqual({
      status: 'skipped-no-session',
      pushed: 0,
      pulled: 0,
    });
    expect(loadEntitlements).not.toHaveBeenCalled();
    expect(transport.push).not.toHaveBeenCalled();
    expect(transport.pull).not.toHaveBeenCalled();
  });

  it('session without the sync feature sends nothing', async () => {
    const transport = fakeTransport();
    const result = await runSyncOnce({
      loadSession: async () => session,
      db: fakeDb(),
      transport,
      loadEntitlements: async () => entitlements([]),
    });
    expect(result).toEqual({
      status: 'skipped-no-entitlement',
      pushed: 0,
      pulled: 0,
    });
    expect(transport.push).not.toHaveBeenCalled();
    expect(transport.pull).not.toHaveBeenCalled();
  });

  it('entitled session runs the engine: empty outbox, pull cursor persisted', async () => {
    const transport = fakeTransport();
    const db = fakeDb();
    const loadEntitlements = vi.fn(async () => entitlements(['sync']));
    const result = await runSyncOnce({
      loadSession: async () => session,
      db,
      transport,
      loadEntitlements,
    });
    expect(result).toMatchObject({
      status: 'ok',
      pushed: 0,
      pulled: 0,
      cursor: 'cursor-1',
    });
    // Gate reads entitlements for the session owner, never a plan name.
    expect(loadEntitlements).toHaveBeenCalledWith('user-1');
    expect(transport.push).not.toHaveBeenCalled(); // nothing pending
    expect(transport.pull).toHaveBeenCalledWith({ cursor: null });
    expect(db.writes.some((sql) => sql.includes('pull_cursor'))).toBe(true);
  });
});
