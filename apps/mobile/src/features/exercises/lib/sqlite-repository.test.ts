import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { LOCAL_MIGRATIONS } from '../../../db/migrations';
import type { LocalExercise } from '../types';
import { CATALOG_SEED } from './catalog-seed';
import {
  createSqliteExerciseRepository,
  EXERCISES_MIGRATION_V4_SQL,
  EXERCISES_MIGRATION_VERSION,
  type ExercisesSqliteDb,
} from './sqlite-repository';

// Real SQLite engine (Node built-in), same approach as
// src/db/migrations.sqlite.test.ts — not a fake recording SQL strings.
function adapter(db: InstanceType<typeof DatabaseSync>): ExercisesSqliteDb {
  return {
    async execAsync(sql) {
      db.exec(sql);
    },
    async runAsync(sql, params) {
      return db.prepare(sql).run(...(params as never[]));
    },
    async getAllAsync<T>(sql: string, params: readonly unknown[] = []) {
      return db.prepare(sql).all(...(params as never[])) as T[];
    },
    async getFirstAsync<T>(sql: string, params: readonly unknown[] = []) {
      return (
        (db.prepare(sql).get(...(params as never[])) as T | undefined) ?? null
      );
    },
    async withTransactionAsync(task) {
      db.exec('BEGIN;');
      try {
        await task(adapter(db));
        db.exec('COMMIT;');
      } catch (error) {
        db.exec('ROLLBACK;');
        throw error;
      }
    },
  };
}

const NOW = '2026-12-12T09:00:00.000Z';

function customExercise(id: string): LocalExercise {
  return {
    id,
    name: 'My Custom Press',
    equipment: 'dumbbell',
    primaryMuscle: 'chest',
    secondaryMuscles: [],
    exerciseType: 'weight-reps',
    assetUrl: null,
    isCustom: true,
    ownerUserId: '01900000-0000-4000-8000-000000000099',
    createdAt: NOW,
    updatedAt: NOW,
    deletedAt: null,
    catalogVersion: 0,
  };
}

describe('exercises SQLite catalog store (migration v4, allocated on #18)', () => {
  it('allocates version 4 and preserves existing rows on upgrade', async () => {
    expect(EXERCISES_MIGRATION_VERSION).toBe(4);
    const db = new DatabaseSync(':memory:');
    // Pre-existing local data from earlier migrations (v1 users).
    db.exec(
      `CREATE TABLE users (
         id TEXT PRIMARY KEY NOT NULL, email TEXT NOT NULL,
         created_at TEXT NOT NULL, updated_at TEXT NOT NULL
       );
       INSERT INTO users VALUES ('user-1', 'a@b.co', '${NOW}', '${NOW}');`,
    );
    const repo = createSqliteExerciseRepository(adapter(db));
    await repo.ensureSchema();
    const user = db
      .prepare('SELECT email FROM users WHERE id = ?')
      .get('user-1') as {
      email: string;
    };
    expect(user.email).toBe('a@b.co');
    db.close();
  });

  it('seeds the bundled catalog once, offline, and records version 1', async () => {
    const db = new DatabaseSync(':memory:');
    const repo = createSqliteExerciseRepository(adapter(db));
    await repo.ensureSchema();
    expect(await repo.ensureCatalogSeeded(NOW)).toBe(CATALOG_SEED.length);
    expect(await repo.ensureCatalogSeeded(NOW)).toBe(0);
    expect(await repo.catalogVersion()).toBe(1);
    const rows = await repo.list(null);
    expect(rows).toHaveLength(CATALOG_SEED.length);
    expect(rows.every((row) => !row.isCustom && row.ownerUserId === null)).toBe(
      true,
    );
    db.close();
  });

  it('applies an admin delta and never overwrites or deletes custom rows', async () => {
    const db = new DatabaseSync(':memory:');
    const repo = createSqliteExerciseRepository(adapter(db));
    await repo.ensureSchema();
    await repo.ensureCatalogSeeded(NOW);

    const custom = customExercise('01900000-0000-4000-8000-000000000777');
    db.prepare(
      `INSERT INTO exercises (
         id, name, equipment, primary_muscle, secondary_muscles,
         exercise_type, asset_url, is_custom, owner_user_id,
         created_at, updated_at, deleted_at, catalog_version
       ) VALUES (?, ?, ?, ?, '[]', ?, NULL, 1, ?, ?, ?, NULL, 0)`,
    ).run(
      custom.id,
      custom.name,
      custom.equipment,
      custom.primaryMuscle,
      custom.exerciseType,
      custom.ownerUserId,
      NOW,
      NOW,
    );

    const edited = {
      ...CATALOG_SEED[0]!,
      name: 'Barbell Bench Press (admin edit)',
      assetUrl: 'https://cdn.example.com/bench.png',
      catalogVersion: 2,
      updatedAt: '2026-12-12T10:00:00.000Z',
    };
    const plan = await repo.applyCatalogDelta(
      {
        version: 2,
        sinceVersion: 1,
        upserts: [
          edited,
          // A catalog row colliding with the custom ID must be skipped.
          { ...edited, id: custom.id, name: 'Catalog overwrite attempt' },
        ],
        deletedIds: [CATALOG_SEED[1]!.id, custom.id],
      },
      '2026-12-12T10:00:00.000Z',
    );
    expect(plan.skippedCustomIds).toContain(custom.id);
    expect(await repo.catalogVersion()).toBe(2);

    const rows = await repo.list(custom.ownerUserId);
    const byId = new Map(rows.map((row) => [row.id, row]));
    expect(byId.get(edited.id)?.name).toBe('Barbell Bench Press (admin edit)');
    expect(byId.get(edited.id)?.assetUrl).toBe(
      'https://cdn.example.com/bench.png',
    );
    expect(byId.get(CATALOG_SEED[1]!.id)?.deletedAt).toBe(
      '2026-12-12T10:00:00.000Z',
    );
    const customAfter = byId.get(custom.id)!;
    expect(customAfter.name).toBe('My Custom Press');
    expect(customAfter.isCustom).toBe(true);
    expect(customAfter.deletedAt).toBeNull();
    db.close();
  });

  it('records recents and image-cache metadata with LRU eviction', async () => {
    const db = new DatabaseSync(':memory:');
    const repo = createSqliteExerciseRepository(adapter(db));
    await repo.ensureSchema();
    await repo.ensureCatalogSeeded(NOW);
    const [first, second] = CATALOG_SEED;

    await repo.recordView(first!.id, '2026-12-12T09:05:00.000Z');
    await repo.recordView(first!.id, '2026-12-12T09:06:00.000Z');
    expect(await repo.recents(null)).toEqual({
      [first!.id]: '2026-12-12T09:06:00.000Z',
    });

    const url = 'https://cdn.example.com/first.png';
    const recorded = await repo.recordCachedImage({
      exerciseId: first!.id,
      assetUrl: url,
      localUri: 'file:///cache/first.png',
      byteSize: 1024,
      lastAccessedAt: NOW,
    });
    expect(recorded).toEqual({ cached: true, evictedExerciseIds: [] });
    expect(
      await repo.cachedImageUri(
        { ...first!, assetUrl: url },
        '2026-12-12T11:00:00.000Z',
      ),
    ).toBe('file:///cache/first.png');
    // Hit stamps last-accessed so eviction is LRU, not download order.
    const stamp = db
      .prepare(
        'SELECT last_accessed_at FROM exercise_image_cache WHERE exercise_id = ?',
      )
      .get(first!.id) as { last_accessed_at: string };
    expect(stamp.last_accessed_at).toBe('2026-12-12T11:00:00.000Z');
    // URL changed in the catalog: stale file is not served.
    expect(
      await repo.cachedImageUri({
        ...first!,
        assetUrl: 'https://cdn.example.com/other.png',
      }),
    ).toBeNull();
    expect(await repo.cachedImageUri(second!)).toBeNull();

    // An image larger than the whole cap is refused, not recorded.
    const refused = await repo.recordCachedImage({
      exerciseId: second!.id,
      assetUrl: 'https://cdn.example.com/huge.png',
      localUri: 'file:///cache/huge.png',
      byteSize: 60 * 1024 * 1024,
      lastAccessedAt: NOW,
    });
    expect(refused.cached).toBe(false);
    db.close();
  });

  it('migration SQL is idempotent when re-applied', async () => {
    const db = new DatabaseSync(':memory:');
    db.exec(EXERCISES_MIGRATION_V4_SQL);
    db.exec(EXERCISES_MIGRATION_V4_SQL);
    const tables = db
      .prepare(
        `SELECT name FROM sqlite_master WHERE type = 'table'
         AND name IN ('exercises', 'catalog_state', 'exercise_recents',
                      'exercise_image_cache') ORDER BY name;`,
      )
      .all() as Array<{ name: string }>;
    expect(tables.map((table) => table.name)).toEqual([
      'catalog_state',
      'exercise_image_cache',
      'exercise_recents',
      'exercises',
    ]);
    db.close();
  });
});

describe('agent-021 PR #31 review findings', () => {
  it('stale or duplicate delta does not regress rows or tombstone', async () => {
    const db = new DatabaseSync(':memory:');
    const repo = createSqliteExerciseRepository(adapter(db));
    await repo.ensureSchema();
    await repo.ensureCatalogSeeded(NOW);
    const edited = {
      ...CATALOG_SEED[0]!,
      name: 'V5 name',
      catalogVersion: 5,
      updatedAt: '2026-12-12T12:00:00.000Z',
    };
    await repo.applyCatalogDelta(
      { version: 5, sinceVersion: 1, upserts: [edited], deletedIds: [] },
      '2026-12-12T12:00:00.000Z',
    );
    const stale = await repo.applyCatalogDelta(
      {
        version: 3,
        sinceVersion: 1,
        upserts: [{ ...edited, name: 'Stale v3 name', catalogVersion: 3 }],
        deletedIds: [edited.id],
      },
      '2026-12-12T13:00:00.000Z',
    );
    expect(stale).toEqual({
      upserts: [],
      deleteIds: [],
      skippedCustomIds: [],
      nextVersion: 5,
    });
    const row = (await repo.list(null)).find((r) => r.id === edited.id)!;
    expect(row.name).toBe('V5 name');
    expect(row.deletedAt).toBeNull();
    expect(await repo.catalogVersion()).toBe(5);
    db.close();
  });

  it("lists catalog + own custom only, never another owner's custom", async () => {
    const db = new DatabaseSync(':memory:');
    const repo = createSqliteExerciseRepository(adapter(db));
    await repo.ensureSchema();
    await repo.ensureCatalogSeeded(NOW);
    const insert = (id: string, owner: string | null) =>
      db
        .prepare(
          `INSERT INTO exercises (id, name, equipment, primary_muscle,
             secondary_muscles, exercise_type, asset_url, is_custom,
             owner_user_id, created_at, updated_at, deleted_at, catalog_version)
           VALUES (?, 'Custom', 'dumbbell', 'chest', '[]', 'weight-reps',
                   NULL, 1, ?, ?, ?, NULL, 0)`,
        )
        .run(id, owner, NOW, NOW);
    insert('custom-a', 'user-A');
    insert('custom-b', 'user-B');
    insert('custom-guest', null);
    await repo.recordView('custom-b', NOW);
    const forA = await repo.list('user-A');
    expect(forA.map((r) => r.id)).toContain('custom-a');
    expect(forA.map((r) => r.id)).not.toContain('custom-b');
    expect(forA.map((r) => r.id)).not.toContain('custom-guest');
    expect(forA).toHaveLength(CATALOG_SEED.length + 1);
    expect(await repo.recents('user-A')).toEqual({});
    const guest = await repo.list(null);
    expect(guest.map((r) => r.id)).toContain('custom-guest');
    expect(guest.map((r) => r.id)).not.toContain('custom-a');
    db.close();
  });
});

describe('migration v4 wiring', () => {
  it('LOCAL_MIGRATIONS v4 is the staged exercises SQL, unchanged', () => {
    const v4 = LOCAL_MIGRATIONS.find(
      (m) => m.version === EXERCISES_MIGRATION_VERSION,
    );
    expect(v4).toBeDefined();
    expect(v4!.sql.trim()).toBe(EXERCISES_MIGRATION_V4_SQL.trim());
  });
});

describe('custom exercise creation (#12)', () => {
  it('persists offline, lists for its owner only, survives a new repository (restart)', async () => {
    const db = new DatabaseSync(':memory:');
    const repo = createSqliteExerciseRepository(adapter(db));
    await repo.ensureSchema();
    await repo.ensureCatalogSeeded(NOW);
    await repo.createCustom(customExercise('custom-1'));

    const mine = await repo.list('01900000-0000-4000-8000-000000000099');
    expect(mine.some((row) => row.id === 'custom-1' && row.isCustom)).toBe(true);
    const other = await repo.list('someone-else');
    expect(other.some((row) => row.id === 'custom-1')).toBe(false);
    const guest = await repo.list(null);
    expect(guest.some((row) => row.id === 'custom-1')).toBe(false);

    // Restart: a fresh repository over the same DB still sees it.
    const restarted = createSqliteExerciseRepository(adapter(db));
    const afterRestart = await restarted.list(
      '01900000-0000-4000-8000-000000000099',
    );
    expect(afterRestart.find((row) => row.id === 'custom-1')?.name).toBe(
      'My Custom Press',
    );
    await expect(
      repo.createCustom({ ...customExercise('x'), isCustom: false }),
    ).rejects.toThrow('not-custom');
  });
});
