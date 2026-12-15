import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
// Real SQLite engine (Node built-in), same harness as the outbox
// foundation tests: two device DBs plus an in-test fake server
// implementing the confirmed sync contract (#18 comment
// 7745894637). The fake validates every request/response against
// the contract schemas, so the engine is proven against the wire
// shape, not against a hand-waved stub. Live sync is not claimed:
// the server endpoint slice lands after this one.
import { DatabaseSync } from 'node:sqlite';
import {
  syncPullRequestSchema,
  syncPullResponseSchema,
  syncPushRequestSchema,
  syncPushResponseSchema,
  type Entitlements,
  type SyncChange,
} from '@avuny/workout-contracts';
import { afterAll, describe, expect, it } from 'vitest';
import { applyLocalMigrations, type MigrationDb } from '../db/migrations';
import { createSyncEngine, type SyncTransport } from './engine';
import { countPendingOutbox, listPendingOutbox, type OutboxDb } from './outbox';

const dir = mkdtempSync(join(tmpdir(), 'workout-sync-engine-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

let deviceSeq = 0;
async function openDevice(name?: string) {
  const file = join(dir, `${name ?? `device-${deviceSeq++}`}.db`);
  const db = new DatabaseSync(file);
  const api: MigrationDb & OutboxDb = {
    async execAsync(sql: string) { db.exec(sql); },
    async runAsync(sql: string, params: readonly unknown[]) {
      db.prepare(sql).run(...(params as never[]));
    },
    async getAllAsync<T>(sql: string, params: readonly unknown[] = []) {
      return db.prepare(sql).all(...(params as never[])) as T[];
    },
    async getFirstAsync<T>(sql: string, params: readonly unknown[] = []) {
      return (db.prepare(sql).get(...(params as never[])) as T | undefined) ?? null;
    },
  };
  await applyLocalMigrations(api);
  return { db, api, file };
}

const SERVER_TIME = '2026-12-15T13:00:00.000Z';

/** In-test fake implementing the confirmed contract, with dedupe. */
function fakeServer() {
  const log: SyncChange[] = [];
  const seenKeys = new Set<string>();
  const calls = { push: 0, pull: 0, pullCursors: [] as (string | null)[] };
  const transport: SyncTransport = {
    async push(request) {
      calls.push++;
      const parsed = syncPushRequestSchema.parse(request);
      for (const change of parsed.changes) {
        if (!seenKeys.has(change.idempotencyKey)) {
          seenKeys.add(change.idempotencyKey);
          log.push(change);
        }
      }
      return syncPushResponseSchema.parse({
        acceptedKeys: parsed.changes.map((c) => c.idempotencyKey),
        serverTime: SERVER_TIME,
        cursor: String(log.length),
      });
    },
    async pull(request) {
      calls.pull++;
      const parsed = syncPullRequestSchema.parse(request);
      calls.pullCursors.push(parsed.cursor);
      const since = parsed.cursor === null ? 0 : Number(parsed.cursor);
      return syncPullResponseSchema.parse({
        changes: log.slice(since).map((c) => ({
          ...c,
          serverUpdatedAt: SERVER_TIME,
        })),
        serverTime: SERVER_TIME,
        nextCursor: String(log.length),
      });
    },
  };
  return { transport, log, calls };
}

function entitlements(features: Entitlements['features']): Entitlements {
  return {
    plan: 'display-only',
    planId: null,
    features,
    limits: {
      'max-templates': null,
      'max-exercises-per-workout': null,
      'max-custom-exercises': null,
    },
    expiresAt: null,
    version: 1,
    issuedAt: SERVER_TIME,
    source: 'override',
  };
}

const WORKOUT_ID = '11111111-1111-4111-8111-111111111111';
const T1 = '2026-12-15T12:00:00.000Z';
const T2 = '2026-12-15T12:30:00.000Z';

function insertWorkout(db: InstanceType<typeof DatabaseSync>) {
  db.prepare(
    `INSERT INTO workouts (id, created_at, updated_at, owner_user_id, title,
       status, started_at) VALUES (?, ?, ?, 'user-1', 'Leg day', 'finished', ?)`,
  ).run(WORKOUT_ID, T1, T1, T1);
}

describe('sync push/pull engine (#16)', () => {
  it('offline create on A syncs to B; delete on B tombstones A', async () => {
    const server = fakeServer();
    const a = await openDevice();
    const b = await openDevice();
    const engineA = createSyncEngine({
      db: a.api,
      transport: server.transport,
      getEntitlements: async () => entitlements(['sync']),
    });
    const engineB = createSyncEngine({
      db: b.api,
      transport: server.transport,
      getEntitlements: async () => entitlements(['sync']),
    });

    // Offline on A: local write only, captured in the outbox.
    insertWorkout(a.db);
    expect(await countPendingOutbox(a.api)).toBe(1);

    const pushA = await engineA.syncOnce();
    expect(pushA).toMatchObject({ status: 'ok', pushed: 1 });
    expect(await countPendingOutbox(a.api)).toBe(0);

    const pullB = await engineB.syncOnce();
    expect(pullB).toMatchObject({ status: 'ok', pushed: 0, pulled: 1 });
    const onB = b.db
      .prepare('SELECT title, deleted_at FROM workouts WHERE id = ?')
      .get(WORKOUT_ID) as { title: string; deleted_at: string | null };
    expect(onB).toEqual({ title: 'Leg day', deleted_at: null });
    // Applying the pull did not echo back into B's outbox.
    expect(await countPendingOutbox(b.api)).toBe(0);

    // Delete on B (tombstone), sync, and A sees the tombstone.
    b.db
      .prepare('UPDATE workouts SET deleted_at = ?, updated_at = ? WHERE id = ?')
      .run(T2, T2, WORKOUT_ID);
    expect(await engineB.syncOnce()).toMatchObject({ status: 'ok', pushed: 1 });
    expect(await engineA.syncOnce()).toMatchObject({ status: 'ok', pulled: 1 });
    const onA = a.db
      .prepare('SELECT deleted_at FROM workouts WHERE id = ?')
      .get(WORKOUT_ID) as { deleted_at: string | null };
    expect(onA.deleted_at).toBe(T2);
    expect(await countPendingOutbox(a.api)).toBe(0);
    a.db.close();
    b.db.close();
  });

  it('no sync feature sends nothing and never calls the transport', async () => {
    const server = fakeServer();
    const device = await openDevice();
    insertWorkout(device.db);
    const engine = createSyncEngine({
      db: device.api,
      transport: server.transport,
      getEntitlements: async () => entitlements([]),
    });
    expect(await engine.syncOnce()).toEqual({
      status: 'skipped-no-entitlement',
      pushed: 0,
      pulled: 0,
    });
    expect(server.calls).toMatchObject({ push: 0, pull: 0 });
    expect(server.log).toHaveLength(0);
    // The change stays pending locally, app fully local.
    expect(await countPendingOutbox(device.api)).toBe(1);
    device.db.close();
  });

  it('retry after a lost push response reuses keys, no duplicates', async () => {
    const server = fakeServer();
    const device = await openDevice();
    insertWorkout(device.db);
    const keysBefore = (await listPendingOutbox(device.api)).map((e) => e.id);

    let firstPush = true;
    const flaky: SyncTransport = {
      async push(request) {
        const response = await server.transport.push(request);
        if (firstPush) {
          firstPush = false;
          // Server took it, response lost: engine must retry with
          // the same persisted idempotency keys.
          throw new Error('response lost');
        }
        return response;
      },
      pull: (request) => server.transport.pull(request),
    };
    const sleeps: number[] = [];
    const engine = createSyncEngine({
      db: device.api,
      transport: flaky,
      getEntitlements: async () => entitlements(['sync']),
      baseDelayMs: 100,
      sleep: async (ms) => { sleeps.push(ms); },
    });
    expect(await engine.syncOnce()).toMatchObject({ status: 'ok', pushed: 1 });
    expect(server.log).toHaveLength(1);
    expect(server.log[0]!.idempotencyKey).toBe(keysBefore[0]);
    expect(sleeps).toEqual([100]);
    expect(await countPendingOutbox(device.api)).toBe(0);
    device.db.close();
  });

  it('push failure records attempts and keeps keys for the next run', async () => {
    const device = await openDevice();
    insertWorkout(device.db);
    const keysBefore = (await listPendingOutbox(device.api)).map((e) => e.id);
    const down: SyncTransport = {
      async push() { throw new Error('offline'); },
      async pull() { throw new Error('offline'); },
    };
    const engine = createSyncEngine({
      db: device.api,
      transport: down,
      getEntitlements: async () => entitlements(['sync']),
      sleep: async () => undefined,
    });
    expect(await engine.syncOnce()).toMatchObject({
      status: 'push-failed',
      pushed: 0,
      error: 'offline',
    });
    const pending = await listPendingOutbox(device.api);
    expect(pending.map((e) => e.id)).toEqual(keysBefore);
    expect(pending[0]).toMatchObject({ attempts: 1, lastError: 'offline' });
    device.db.close();
  });

  it('pull cursor persists across restart and is not replayed', async () => {
    const server = fakeServer();
    const a = await openDevice();
    insertWorkout(a.db);
    await createSyncEngine({
      db: a.api,
      transport: server.transport,
      getEntitlements: async () => entitlements(['sync']),
    }).syncOnce();
    a.db.close();

    let b = await openDevice('cursor-device');
    const makeEngine = () =>
      createSyncEngine({
        db: b.api,
        transport: server.transport,
        getEntitlements: async () => entitlements(['sync']),
      });
    expect(await makeEngine().syncOnce()).toMatchObject({
      status: 'ok',
      pulled: 1,
      cursor: '1',
    });
    b.db.close();

    // Restart: same DB file, cursor read back from sync_state.
    b = await openDevice('cursor-device');
    expect(await makeEngine().syncOnce()).toMatchObject({
      status: 'ok',
      pulled: 0,
      cursor: '1',
    });
    expect(server.calls.pullCursors).toEqual([null, null, '1']);
    b.db.close();
  });
});
