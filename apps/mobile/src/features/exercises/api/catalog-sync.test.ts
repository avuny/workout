import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { filterExercises } from '../lib/exercise-list';
import { CATALOG_SEED } from '../lib/catalog-seed';
import {
  createSqliteExerciseRepository,
  type ExercisesSqliteDb,
  type SqliteExerciseRepository,
} from '../lib/sqlite-repository';
import { syncExerciseCatalog } from './catalog-sync';

// Real SQLite engine (Node built-in), same adapter as
// lib/sqlite-repository.test.ts. The fetch stub stands in for the
// server route; the generated client + mutator run for real.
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

const NOW = '2026-12-14T07:00:00.000Z';
const OWNER = '01900000-0000-4000-8000-000000000099';

async function freshRepo(): Promise<{
  db: InstanceType<typeof DatabaseSync>;
  repo: SqliteExerciseRepository;
}> {
  const db = new DatabaseSync(':memory:');
  const repo = createSqliteExerciseRepository(adapter(db));
  await repo.ensureSchema();
  await repo.ensureCatalogSeeded(NOW);
  return { db, repo };
}

function insertCustom(
  db: InstanceType<typeof DatabaseSync>,
  id: string,
  name: string,
) {
  db.prepare(
    `INSERT INTO exercises (
       id, name, equipment, primary_muscle, secondary_muscles,
       exercise_type, asset_url, is_custom, owner_user_id,
       created_at, updated_at, deleted_at, catalog_version
     ) VALUES (?, ?, 'dumbbell', 'chest', '[]', 'weight-reps', NULL, 1, ?, ?, ?, NULL, 0)`,
  ).run(id, name, OWNER, NOW, NOW);
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

describe('catalog delta sync + acceptance scenario (#11)', () => {
  it('fresh install seeds once; offline list/search/filter/Recent/placeholder work from local DB', async () => {
    const { db, repo } = await freshRepo();
    expect(await repo.ensureCatalogSeeded(NOW)).toBe(0);
    expect(await repo.catalogVersion()).toBe(1);

    // Airplane mode: sync reports offline, local data untouched.
    const offline = await syncExerciseCatalog(repo, {
      fetchFn: async () => {
        throw new TypeError('Network request failed');
      },
      baseUrl: 'http://localhost:8787',
      now: () => NOW,
    });
    expect(offline).toEqual({ status: 'offline', version: 1 });

    const rows = await repo.list(null);
    expect(rows).toHaveLength(CATALOG_SEED.length);
    const alphabetical = filterExercises(
      rows,
      { query: '', equipment: null, muscle: null, mode: 'alphabetical' },
      {},
    );
    expect(alphabetical[0]?.name <= (alphabetical[1]?.name ?? '')).toBe(true);

    const target = rows[0]!;
    const searched = filterExercises(
      rows,
      {
        query: target.name.slice(0, 4).toLowerCase(),
        equipment: target.equipment,
        muscle: target.primaryMuscle,
        mode: 'alphabetical',
      },
      {},
    );
    expect(searched.map((row) => row.id)).toContain(target.id);

    await repo.recordView(target.id, NOW);
    const recents = await repo.recents(null);
    const recentFirst = filterExercises(
      rows,
      { query: '', equipment: null, muscle: null, mode: 'recent' },
      recents,
    );
    expect(recentFirst[0]?.id).toBe(target.id);

    // No cached image file: placeholder path (null URI) offline.
    expect(await repo.cachedImageUri(target, NOW)).toBeNull();
    db.close();
  });

  it('admin edit/delete delta arrives via generated client; custom rows untouched', async () => {
    const { db, repo } = await freshRepo();
    const edited = CATALOG_SEED[0]!;
    const deleted = CATALOG_SEED[1]!;
    // Custom row colliding with a catalog ID in the delta, plus a
    // normal custom row the delta also tries to delete.
    insertCustom(db, '01900000-0000-4000-8000-000000000777', 'My Press');
    const urls: string[] = [];
    const result = await syncExerciseCatalog(repo, {
      fetchFn: async (input) => {
        urls.push(String(input));
        return jsonResponse({
          version: 3,
          sinceVersion: 1,
          upserts: [
            {
              ...edited,
              name: 'Admin Renamed Press',
              updatedAt: NOW,
              catalogVersion: 2,
            },
            {
              ...edited,
              id: '01900000-0000-4000-8000-000000000777',
              name: 'Catalog Takeover Attempt',
              updatedAt: NOW,
              catalogVersion: 3,
            },
          ],
          deletedIds: [deleted.id, '01900000-0000-4000-8000-000000000777'],
        });
      },
      baseUrl: 'http://localhost:8787',
      now: () => NOW,
    });

    expect(urls).toEqual([
      'http://localhost:8787/catalog/exercises?sinceVersion=1',
    ]);
    expect(result.status).toBe('updated');
    expect(await repo.catalogVersion()).toBe(3);

    const rows = await repo.list(OWNER);
    const renamed = rows.find((row) => row.id === edited.id);
    expect(renamed?.name).toBe('Admin Renamed Press');
    expect(renamed?.catalogVersion).toBe(2);
    // Deleted catalog row is tombstoned and filtered out of the list.
    expect(rows.find((row) => row.id === deleted.id)?.deletedAt).toBe(NOW);
    const visible = filterExercises(
      rows,
      { query: '', equipment: null, muscle: null, mode: 'alphabetical' },
      {},
    );
    expect(visible.some((row) => row.id === deleted.id)).toBe(false);
    // Custom row survived both the colliding upsert and the delete.
    const custom = rows.find(
      (row) => row.id === '01900000-0000-4000-8000-000000000777',
    );
    expect(custom?.name).toBe('My Press');
    expect(custom?.isCustom).toBe(true);
    expect(custom?.deletedAt).toBeNull();
    db.close();
  });

  it('304 is not-modified and a contract-violating payload never reaches the DB', async () => {
    const { db, repo } = await freshRepo();
    const notModified = await syncExerciseCatalog(repo, {
      fetchFn: async () => new Response(null, { status: 304 }),
      baseUrl: 'http://localhost:8787',
      now: () => NOW,
    });
    expect(notModified).toEqual({ status: 'not-modified', version: 1 });

    const bad = await syncExerciseCatalog(repo, {
      fetchFn: async () =>
        jsonResponse({
          version: 2,
          sinceVersion: 1,
          upserts: [{ ...CATALOG_SEED[0], isCustom: true, catalogVersion: 2 }],
          deletedIds: [],
        }),
      baseUrl: 'http://localhost:8787',
      now: () => NOW,
    });
    expect(bad.status).toBe('error');
    expect(await repo.catalogVersion()).toBe(1);
    expect(await repo.list(null)).toHaveLength(CATALOG_SEED.length);
    db.close();
  });
});
