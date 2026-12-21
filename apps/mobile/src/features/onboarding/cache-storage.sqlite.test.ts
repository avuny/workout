import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
// Real SQLite engine (Node built-in), real file, real transactions: the defect
// this covers only exists between connections, so a fake would have hidden it.
import { DatabaseSync } from 'node:sqlite';
import { afterAll, describe, expect, it } from 'vitest';

import { queueHandle } from '../../db/connection-queue';
import {
  cacheDbFrom,
  sqliteCarouselStorage,
  type CacheDbHandle,
} from './cache-storage';

/**
 * The store owns the connection and the transaction; the cache writes through
 * it (#240).
 *
 * The bug: `expoCacheDb()` opened `workout.db` a second time, uncached. A write
 * transaction is exclusive per file, not per connection, so while the store held
 * `withTransactionAsync` the cache's write was rejected with "cannot start a
 * transaction within a transaction", the store's rollback then failed with
 * "cannot rollback - no transaction is active", and the workout write was lost -
 * on a device, intermittently, while every unit test passed because the suite
 * runs against an in-memory repository with no connections in it.
 *
 * These three cases are the mechanism, the fixed path and the boundary the fix
 * must not cross: a second connection is what breaks (1), the cache writing
 * through the store's connection is what works (2), and a cache write issued
 * while the store's transaction is open waits for it and survives its rollback
 * rather than joining it (3, #292).
 */

const dir = mkdtempSync(join(tmpdir(), 'workout-connection-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const SCHEMA = `
  CREATE TABLE sessions (id TEXT PRIMARY KEY);
  CREATE TABLE cache_entries (key TEXT PRIMARY KEY, value TEXT, updated_at TEXT);
`;

/**
 * The store's connection as the app hands it out: one queue over every
 * statement, and a transaction that holds the queue for its whole body. The
 * `node:sqlite` adapter supplies the BEGIN/COMMIT/ROLLBACK contract expo's
 * handle has, on the real engine.
 */
function queuedHandle(db: InstanceType<typeof DatabaseSync>) {
  const direct = handle(db);
  const connection = {
    ...direct,
    async withTransactionAsync(task: (tx: CacheDbHandle) => Promise<void>) {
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
  return queueHandle(connection, ['runAsync', 'getFirstAsync']);
}

function handle(db: InstanceType<typeof DatabaseSync>): CacheDbHandle {
  return {
    async runAsync(sql, params = []) {
      db.prepare(sql).run(...(params as never[]));
    },
    async getFirstAsync<T>(
      sql: string,
      params: (string | number | null)[] = [],
    ) {
      return (
        (db.prepare(sql).get(...(params as never[])) as T | undefined) ?? null
      );
    },
  };
}

describe('one connection owns the transaction', () => {
  it('a second connection cannot write while the store holds a transaction', () => {
    const file = join(dir, 'two-connections.db');
    const store = new DatabaseSync(file);
    store.exec(SCHEMA);
    store.exec('BEGIN IMMEDIATE');
    store.prepare('INSERT INTO sessions (id) VALUES (?)').run('s1');

    // The old cache path: its own handle on the same file.
    const second = new DatabaseSync(file);
    second.exec('PRAGMA busy_timeout = 0');
    let failure: unknown;
    try {
      second
        .prepare(
          'INSERT INTO cache_entries (key, value, updated_at) VALUES (?, ?, ?)',
        )
        .run('carousel.dismissed', 'yes', '2026-12-19T00:00:00.000Z');
    } catch (error) {
      failure = error;
    }

    expect(
      failure,
      'a second connection wrote inside the store transaction',
    ).toBeInstanceOf(Error);
    expect(String(failure)).toMatch(/locked|busy/i);

    store.exec('COMMIT');
    second.close();
    store.close();
  });

  it('the cache writes through the store connection while its transaction is open', async () => {
    const file = join(dir, 'one-connection.db');
    const store = new DatabaseSync(file);
    store.exec(SCHEMA);
    const cache = sqliteCarouselStorage(cacheDbFrom(handle(store)));

    store.exec('BEGIN IMMEDIATE');
    store.prepare('INSERT INTO sessions (id) VALUES (?)').run('s1');
    // The fixed path: no second connection, so no rejected BEGIN.
    await expect(
      cache.setItem('carousel.dismissed', 'yes'),
    ).resolves.toBeUndefined();
    expect(await cache.getItem('carousel.dismissed')).toBe('yes');
    store.exec('COMMIT');

    // A reader opened afterwards sees both writes, committed together.
    const after = new DatabaseSync(file);
    expect(after.prepare('SELECT id FROM sessions').get()).toMatchObject({
      id: 's1',
    });
    expect(
      after
        .prepare('SELECT value FROM cache_entries WHERE key = ?')
        .get('carousel.dismissed'),
    ).toMatchObject({
      value: 'yes',
    });
    after.close();
    store.close();
  });

  // The semantics changed with #292: the queue is on the connection now, so a
  // cache write waits for the store's transaction instead of joining it. The
  // old expectation here - that the cache write rolls back with the store - was
  // written to make a "database is locked" go away, and it encoded the opposite
  // of the rule we want: a cache write is its own state, not part of the store's
  // transaction, so it must survive a rollback. Kept rather than deleted so the
  // change of meaning is visible in the file.
  it('waits for the store transaction instead of joining it', async () => {
    const file = join(dir, 'rollback.db');
    const store = new DatabaseSync(file);
    store.exec(SCHEMA);
    const connection = queuedHandle(store);
    const cache = sqliteCarouselStorage(cacheDbFrom(connection));

    let cacheWrite: Promise<void> | null = null;
    await connection
      .withTransactionAsync(async (tx) => {
        // The body's own statements go through the transaction's direct handle:
        // a statement on the queued handle would wait for the transaction that
        // is waiting for it.
        await tx.runAsync('INSERT INTO sessions (id) VALUES (?)', ['s1']);
        // Issued while the transaction is open and not awaited here: it is
        // waiting for the transaction, not running inside it.
        cacheWrite = cache.setItem('carousel.dismissed', 'yes');
        throw new Error('the store write failed and its transaction rolls back');
      })
      .catch(() => undefined);
    await cacheWrite;

    expect(await cache.getItem('carousel.dismissed')).toBe('yes');
    const after = new DatabaseSync(file);
    expect(
      after.prepare('SELECT count(*) AS n FROM sessions').get(),
    ).toMatchObject({ n: 0 });
    after.close();
    store.close();
  });
});
