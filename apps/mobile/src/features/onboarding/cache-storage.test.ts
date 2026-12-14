import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterAll, describe, expect, it } from 'vitest';
import { applyLocalMigrations, type MigrationDb } from '../../db/migrations';
import { sqliteCarouselStorage, type CacheDb } from './cache-storage';
import { CAROUSEL_STORAGE_KEY, loadCarousel } from './carousel';

const dir = mkdtempSync(join(tmpdir(), 'workout-cache-'));
const file = join(dir, 'workout.db');
afterAll(() => rmSync(dir, { recursive: true, force: true }));

function migrationAdapter(db: InstanceType<typeof DatabaseSync>): MigrationDb {
  return {
    async execAsync(sql: string) { db.exec(sql); },
    async getFirstAsync<T>(sql: string) {
      return (db.prepare(sql).get() as T | undefined) ?? null;
    },
  };
}

function cacheDb(db: InstanceType<typeof DatabaseSync>): CacheDb {
  return {
    async run(sql, params = []) { db.prepare(sql).run(...params); },
    async first<T>(sql: string, params: (string | number | null)[] = []) {
      return (db.prepare(sql).get(...params) as T | undefined) ?? null;
    },
  };
}

describe('carousel cache on real SQLite', () => {
  it('writes, overwrites and reads the cached payload through migration v3', async () => {
    const db = new DatabaseSync(file);
    await applyLocalMigrations(migrationAdapter(db));
    const storage = sqliteCarouselStorage(cacheDb(db), () => new Date('2026-12-11T20:00:00.000Z'));

    expect(await storage.getItem(CAROUSEL_STORAGE_KEY)).toBeNull();
    await storage.setItem(CAROUSEL_STORAGE_KEY, '{"version":"v1","slides":[]}');
    expect(await storage.getItem(CAROUSEL_STORAGE_KEY)).toBe('{"version":"v1","slides":[]}');
    await storage.setItem(CAROUSEL_STORAGE_KEY, '{"version":"v2","slides":[]}');
    expect(await storage.getItem(CAROUSEL_STORAGE_KEY)).toBe('{"version":"v2","slides":[]}');
    const row = db.prepare('SELECT updated_at AS updatedAt FROM cache_entries WHERE key = ?')
      .get(CAROUSEL_STORAGE_KEY) as { updatedAt: string };
    expect(row.updatedAt).toBe('2026-12-11T20:00:00.000Z');

    // A relaunch sees the cached version and revalidates it.
    const seen: { etag?: string | null } = {};
    const fetchFn = (async (_url: string, init?: RequestInit) => {
      seen.etag = (init?.headers as Record<string, string> | undefined)?.['if-none-match'] ?? null;
      return new Response(null, { status: 304 });
    }) as typeof fetch;
    const result = await loadCarousel({ fetchFn, baseUrl: 'http://api.test', storage, bundled: [] });
    expect(seen.etag).toBe('"v2"');
    expect(result.source).toBe('cache');
    db.close();
  });
});
