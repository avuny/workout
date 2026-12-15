import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterAll, describe, expect, it } from 'vitest';
import { applyLocalMigrations, LOCAL_MIGRATIONS, type MigrationDb } from '../../db/migrations';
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

  it('upgrades a v2 database to v3, keeps its rows, and serves the last payload offline after a relaunch', async () => {
    const v2dir = mkdtempSync(join(tmpdir(), 'workout-cache-v2-'));
    const v2file = join(v2dir, 'workout.db');

    // A device that stopped at v2: users/sessions exist, the cache table does not.
    let v2 = new DatabaseSync(v2file);
    v2.exec('CREATE TABLE _migrations (version INTEGER PRIMARY KEY NOT NULL);');
    for (const migration of LOCAL_MIGRATIONS.filter((entry) => entry.version <= 2)) {
      v2.exec(migration.sql);
      v2.prepare('INSERT INTO _migrations (version) VALUES (?)').run(migration.version);
    }
    v2.prepare('INSERT INTO users (id, email, email_verified, created_at, updated_at) VALUES (?, ?, ?, ?, ?)')
      .run('user-1', 'a@b.co', 0, '2026-12-11T00:00:00.000Z', '2026-12-11T00:00:00.000Z');
    expect(
      v2.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='cache_entries'").get(),
    ).toBeUndefined();
    v2.close();

    // Relaunch on the newer app: v3 arrives with the rest of the pending migrations.
    v2 = new DatabaseSync(v2file);
    expect(await applyLocalMigrations(migrationAdapter(v2))).toBe(8);
    expect(v2.prepare('SELECT email FROM users WHERE id = ?').get('user-1')).toEqual({ email: 'a@b.co' });
    expect(
      v2.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='cache_entries'").get(),
    ).toBeTruthy();

    const payload = {
      version: 'a1b2c3d4',
      slides: [
        {
          id: '11111111-1111-4111-8111-111111111111',
          title: 'Cached',
          subtitle: null,
          imageUrl: 'https://cdn.example.com/slides/welcome.webp',
        },
      ],
    };
    await sqliteCarouselStorage(cacheDb(v2)).setItem(CAROUSEL_STORAGE_KEY, JSON.stringify(payload));
    v2.close();

    // Next launch with no network: the last valid payload is served from the cache.
    v2 = new DatabaseSync(v2file);
    const offline = (async () => {
      throw new Error('offline');
    }) as unknown as typeof fetch;
    const result = await loadCarousel({
      fetchFn: offline,
      baseUrl: 'http://api.test',
      storage: sqliteCarouselStorage(cacheDb(v2)),
      bundled: [],
    });
    expect(result.source).toBe('cache');
    expect(result.version).toBe('a1b2c3d4');
    expect(result.slides.map((slide) => slide.title)).toEqual(['Cached']);
    v2.close();
    rmSync(v2dir, { recursive: true, force: true });
  });
});
