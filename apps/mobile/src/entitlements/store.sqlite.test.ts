import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
// Real SQLite engine (Node built-in) — not a fake recording SQL.
import { DatabaseSync } from 'node:sqlite';
import type { Entitlements } from '@avuny/workout-contracts';
import { afterAll, describe, expect, it } from 'vitest';
import { queueHandle } from '../db/connection-queue';
import { applyLocalMigrations, LOCAL_MIGRATIONS } from '../db/migrations';
import { refreshEntitlements } from './api';
import { resolveEffectiveEntitlements } from './cache';
import { checkCreation } from './enforcement';
import {
  createEntitlementCacheStore,
  ENTITLEMENT_CACHE_MIGRATION_V9_SQL,
  type EntitlementCacheDb,
} from './store';

/**
 * The app's connection queue, over the real engine (#292): the store's
 * statements and the entitlement write share one queue, and a transaction holds
 * it for its whole body.
 */
type QueuedConnection = EntitlementCacheDb & {
  withTransactionAsync(
    task: (tx: EntitlementCacheDb) => Promise<void>,
  ): Promise<void>;
};

/**
 * `node:sqlite` has no `withTransactionAsync`; this is the same BEGIN/COMMIT/
 * ROLLBACK contract expo's handle offers, on the real engine, on the one
 * connection - so a statement issued outside the transaction is either inside
 * it (the bug) or waiting for it (the fix).
 */
function transactional(
  db: InstanceType<typeof DatabaseSync>,
): QueuedConnection {
  const direct = adapter(db);
  return {
    ...direct,
    async withTransactionAsync(task) {
      db.exec('BEGIN IMMEDIATE;');
      try {
        await task(direct);
        db.exec('COMMIT;');
      } catch (error) {
        db.exec('ROLLBACK;');
        throw error;
      }
    },
  };
}

function queuedConnection(
  db: InstanceType<typeof DatabaseSync>,
): QueuedConnection {
  return queueHandle<QueuedConnection>(transactional(db), [
    'execAsync',
    'runAsync',
    'getFirstAsync',
  ]);
}

const NOW = '2026-12-15T12:00:00.000Z';
const OWNER = '01900000-0000-4000-8000-000000000099';
const dir = mkdtempSync(join(tmpdir(), 'workout-entitlements-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

function adapter(db: InstanceType<typeof DatabaseSync>): EntitlementCacheDb {
  return {
    async execAsync(sql) {
      db.exec(sql);
    },
    async runAsync(sql, params) {
      return db.prepare(sql).run(...(params as never[]));
    },
    async getFirstAsync<T>(sql: string, params: readonly unknown[] = []) {
      return (db.prepare(sql).get(...(params as never[])) as T | undefined) ?? null;
    },
  };
}

const pro: Entitlements = {
  plan: 'pro',
  planId: '01900000-0000-4000-8000-0000000000aa',
  features: ['sync', 'charts', 'ai-plan'],
  limits: {
    'max-templates': null,
    'max-exercises-per-workout': null,
    'max-custom-exercises': null,
  },
  expiresAt: null,
  version: 7,
  issuedAt: NOW,
  source: 'override',
};

function jsonResponse(body: unknown, status = 200, etag?: string): Response {
  return new Response(status === 304 ? null : JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json',
      ...(etag ? { etag } : {}),
    },
  });
}

describe('entitlement cache store on real SQLite (#15 slice 3)', () => {
  it('v9 SQL in LOCAL_MIGRATIONS is the tested store SQL', () => {
    const v9 = LOCAL_MIGRATIONS.find((m) => m.version === 9);
    expect(v9?.sql).toBe(ENTITLEMENT_CACHE_MIGRATION_V9_SQL);
  });

  it('persists across close/reopen; singleton replace; corrupt row reads as no cache', async () => {
    const file = join(dir, 'cache.db');
    let db = new DatabaseSync(file);
    expect(
      await applyLocalMigrations({
        execAsync: async (sql) => db.exec(sql),
        getFirstAsync: async <T,>(sql: string) =>
          (db.prepare(sql).get() as T | undefined) ?? null,
      }),
    ).toBe(9);
    let store = createEntitlementCacheStore(adapter(db));
    expect(await store.read()).toBeNull();
    await store.write({
      entitlements: pro,
      ownerUserId: OWNER,
      fetchedAt: NOW,
      etag: '"v7"',
    });
    db.close();

    db = new DatabaseSync(file);
    store = createEntitlementCacheStore(adapter(db));
    const read = await store.read();
    expect(read?.entitlements).toEqual(pro);
    expect(read?.ownerUserId).toBe(OWNER);
    expect(read?.etag).toBe('"v7"');

    // Singleton: a guest refresh replaces the row, never accumulates.
    await store.write({
      entitlements: { ...pro, source: 'guest', version: 8 },
      ownerUserId: null,
      fetchedAt: NOW,
      etag: '"v8"',
    });
    const rows = db.prepare('SELECT COUNT(*) AS n FROM entitlement_cache').get() as {
      n: number;
    };
    expect(rows.n).toBe(1);
    expect((await store.read())?.ownerUserId).toBeNull();

    db.prepare("UPDATE entitlement_cache SET payload = 'not-json'").run();
    expect(await store.read()).toBeNull();

    // Valid JSON that fails entitlementsSchema (a limit as a string)
    // is also no cache: the schema guard, not just JSON.parse,
    // decides what a screen may gate on.
    const schemaInvalid = JSON.stringify({
      ...pro,
      limits: { ...pro.limits, 'max-templates': 'unlimited' },
    });
    db.prepare('UPDATE entitlement_cache SET payload = ?').run(schemaInvalid);
    expect(await store.read()).toBeNull();
    db.close();
  });

  it('refresh: 200 caches + etag, 304 restarts grace, offline/401 keep cache', async () => {
    const db = new DatabaseSync(':memory:');
    const store = createEntitlementCacheStore(adapter(db));
    await store.ensureSchema();
    const seen: { url: string; headers: Record<string, string> }[] = [];
    let next: () => Promise<Response> = async () =>
      jsonResponse(pro, 200, '"v7"');
    const fetchFn = (async (url: string, init?: RequestInit) => {
      seen.push({
        url,
        headers: (init?.headers ?? {}) as Record<string, string>,
      });
      return next();
    }) as typeof fetch;

    const updated = await refreshEntitlements(store, {
      token: 'session-token',
      ownerUserId: OWNER,
      fetchFn,
      baseUrl: 'http://test',
      now: () => new Date(NOW),
    });
    expect(updated).toEqual({ status: 'updated', version: 7 });
    expect(seen[0]?.url).toBe('http://test/entitlements');
    expect(seen[0]?.headers.authorization).toBe('Bearer session-token');
    expect((await store.read())?.etag).toBe('"v7"');

    // Conditional revalidation a day later: 304 keeps payload,
    // fetchedAt moves so grace restarts from revalidation.
    next = async () => jsonResponse(null, 304);
    const revalidatedAt = '2026-12-16T12:00:00.000Z';
    const notModified = await refreshEntitlements(store, {
      token: 'session-token',
      ownerUserId: OWNER,
      fetchFn,
      baseUrl: 'http://test',
      now: () => new Date(revalidatedAt),
    });
    expect(notModified).toEqual({ status: 'not-modified', version: 7 });
    expect(seen[1]?.headers['if-none-match']).toBe('"v7"');
    expect((await store.read())?.fetchedAt).toBe(revalidatedAt);
    expect((await store.read())?.entitlements).toEqual(pro);

    next = async () => {
      throw new Error('airplane mode');
    };
    expect(
      await refreshEntitlements(store, {
        ownerUserId: OWNER,
        fetchFn,
        baseUrl: 'http://test',
      }),
    ).toEqual({ status: 'offline' });
    expect((await store.read())?.entitlements).toEqual(pro);

    next = async () =>
      jsonResponse({ error: { code: 'UNAUTHORIZED', message: 'no' } }, 401);
    expect(
      await refreshEntitlements(store, {
        token: 'stale',
        ownerUserId: OWNER,
        fetchFn,
        baseUrl: 'http://test',
      }),
    ).toEqual({ status: 'unauthorized' });
    expect((await store.read())?.entitlements).toEqual(pro);

    next = async () => jsonResponse({ nope: true }, 200);
    const invalid = await refreshEntitlements(store, {
      ownerUserId: OWNER,
      fetchFn,
      baseUrl: 'http://test',
    });
    expect(invalid.status).toBe('error');
    expect((await store.read())?.entitlements).toEqual(pro);
    db.close();
  });

  it('guest refresh sends no auth header and caches the default payload', async () => {
    const db = new DatabaseSync(':memory:');
    const store = createEntitlementCacheStore(adapter(db));
    await store.ensureSchema();
    const guest: Entitlements = {
      ...pro,
      plan: 'free',
      features: [],
      limits: {
        'max-templates': 3,
        'max-exercises-per-workout': 10,
        'max-custom-exercises': 5,
      },
      source: 'guest',
    };
    let headers: Record<string, string> = {};
    const fetchFn = (async (_url: string, init?: RequestInit) => {
      headers = (init?.headers ?? {}) as Record<string, string>;
      return jsonResponse(guest, 200, '"g1"');
    }) as typeof fetch;
    const result = await refreshEntitlements(store, {
      ownerUserId: null,
      fetchFn,
      baseUrl: 'http://test',
      now: () => new Date(NOW),
    });
    expect(result.status).toBe('updated');
    expect(headers.authorization).toBeUndefined();
    expect((await store.read())?.ownerUserId).toBeNull();
    db.close();
  });

  it('downgrade past grace keeps existing over-limit data readable/editable, blocks new only', async () => {
    const db = new DatabaseSync(':memory:');
    await applyLocalMigrations({
      execAsync: async (sql) => db.exec(sql),
      getFirstAsync: async <T,>(sql: string) =>
        (db.prepare(sql).get() as T | undefined) ?? null,
    });
    // Five templates + six custom exercises: over Free (3 / 5),
    // created while the cached override (null limits) applied.
    for (let i = 0; i < 5; i++) {
      db.prepare(
        `INSERT INTO workout_templates
           (id, owner_user_id, is_example, title, notes, created_at, updated_at, deleted_at)
         VALUES (?, ?, 0, ?, NULL, ?, ?, NULL)`,
      ).run(`tpl-${i}`, OWNER, `Template ${i}`, NOW, NOW);
    }
    for (let i = 0; i < 6; i++) {
      db.prepare(
        `INSERT INTO exercises
           (id, name, equipment, primary_muscle, secondary_muscles, exercise_type,
            asset_url, is_custom, owner_user_id, created_at, updated_at, deleted_at, catalog_version)
         VALUES (?, ?, 'dumbbell', 'chest', '[]', 'weight-reps', NULL, 1, ?, ?, ?, NULL, 0)`,
      ).run(`custom-${i}`, `Custom ${i}`, OWNER, NOW, NOW);
    }
    const store = createEntitlementCacheStore(adapter(db));
    await store.write({
      entitlements: pro,
      ownerUserId: OWNER,
      fetchedAt: NOW,
      etag: '"v7"',
    });

    // Eight days offline: past grace, default limits apply again.
    const later = new Date('2026-12-23T12:00:01.000Z');
    const effective = resolveEffectiveEntitlements(
      await store.read(),
      OWNER,
      later,
    );
    expect(effective.reason).toBe('past-grace');

    const templates = db
      .prepare(
        'SELECT COUNT(*) AS n FROM workout_templates WHERE owner_user_id = ? AND deleted_at IS NULL AND is_example = 0',
      )
      .get(OWNER) as { n: number };
    const customs = db
      .prepare(
        'SELECT COUNT(*) AS n FROM exercises WHERE is_custom = 1 AND owner_user_id = ? AND deleted_at IS NULL',
      )
      .get(OWNER) as { n: number };
    expect(templates.n).toBe(5);
    expect(customs.n).toBe(6);
    expect(
      checkCreation(effective.entitlements, 'max-templates', templates.n)
        .allowed,
    ).toBe(false);
    expect(
      checkCreation(effective.entitlements, 'max-custom-exercises', customs.n)
        .allowed,
    ).toBe(false);

    // Editing existing rows is never gated by the count.
    db.prepare("UPDATE workout_templates SET title = 'Renamed' WHERE id = 'tpl-0'").run();
    db.prepare("UPDATE exercises SET name = 'Renamed custom' WHERE id = 'custom-0'").run();
    expect(
      (db.prepare("SELECT title FROM workout_templates WHERE id = 'tpl-0'").get() as { title: string }).title,
    ).toBe('Renamed');
    db.close();
  });

  it('an entitlement write issued during a store transaction survives its rollback', async () => {
    // #292: the queue is on the connection, so a write from another module that
    // is issued while a store transaction is open WAITS for it instead of joining
    // it. Before that, this returned null: the entitlement row was written inside
    // the workout transaction and died with its rollback, which downgrades a
    // paying user to guest limits with no action of theirs.
    const file = join(dir, 'entitlement-rollback.db');
    const raw = new DatabaseSync(file);
    const connection = queuedConnection(raw);
    const store = createEntitlementCacheStore(connection);
    await store.ensureSchema();
    await connection.execAsync('CREATE TABLE IF NOT EXISTS store_txn (id TEXT PRIMARY KEY);');

    let cacheWrite: Promise<void> | null = null;
    await connection
      .withTransactionAsync(async (tx) => {
        await tx.execAsync("INSERT INTO store_txn (id) VALUES ('w1');");
        // The other module's write, issued while the transaction is open. It is
        // not awaited here: it is waiting for this transaction to finish.
        cacheWrite = store.write({
          entitlements: pro,
          ownerUserId: OWNER,
          fetchedAt: NOW,
          etag: '"v7"',
        });
        throw new Error('the workout write failed and the transaction rolls back');
      })
      .catch(() => undefined);
    await cacheWrite;

    expect(await store.read()).not.toBeNull();
    raw.close();
  });
});
