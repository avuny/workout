import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
// Real SQLite engine (Node built-in), real file, real transactions: the defect
// this covers only exists between connections, so a fake would have hidden it.
import { DatabaseSync } from 'node:sqlite';
import { afterAll, describe, expect, it } from 'vitest';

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
 * These three cases are the mechanism, the fixed path and the atomicity the fix
 * buys: a second connection is what breaks (1), the cache writing through the
 * store's connection is what works (2), and a cache write now commits or rolls
 * back with the store's transaction instead of standing alone (3).
 */

const dir = mkdtempSync(join(tmpdir(), 'workout-connection-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const SCHEMA = `
  CREATE TABLE sessions (id TEXT PRIMARY KEY);
  CREATE TABLE cache_entries (key TEXT PRIMARY KEY, value TEXT, updated_at TEXT);
`;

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

  it('rolls the cache write back with the store transaction instead of leaving it behind', async () => {
    const file = join(dir, 'rollback.db');
    const store = new DatabaseSync(file);
    store.exec(SCHEMA);
    const cache = sqliteCarouselStorage(cacheDbFrom(handle(store)));

    store.exec('BEGIN IMMEDIATE');
    store.prepare('INSERT INTO sessions (id) VALUES (?)').run('s1');
    await cache.setItem('carousel.dismissed', 'yes');
    store.exec('ROLLBACK');

    expect(await cache.getItem('carousel.dismissed')).toBeNull();
    const after = new DatabaseSync(file);
    expect(
      after.prepare('SELECT count(*) AS n FROM sessions').get(),
    ).toMatchObject({ n: 0 });
    after.close();
    store.close();
  });
});
