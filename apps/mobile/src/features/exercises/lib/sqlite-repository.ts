import type { LocalExercise, Muscle } from '../types';
import {
  planCatalogDelta,
  planCatalogSeed,
  type CatalogDeltaInput,
  type CatalogDeltaPlan,
} from './catalog-delta';
import { CATALOG_SEED, CATALOG_SEED_VERSION } from './catalog-seed';
import type { ExerciseRecents } from './exercise-list';
import {
  cachedImageUri,
  planImageCacheEviction,
  type ExerciseImageCacheEntry,
} from './image-cache';
import type { ExerciseRepository } from './repository';

/**
 * SQLite catalog store for Slice 3 (issue #11).
 *
 * Migration version v4 and server migration 0004 were allocated to
 * agent-019 by avuny on sync issue #18 (comment 7648615402); versions
 * are never self-picked. Under avuny's C-for-wiring grant (#18
 * comment 7670264506) this SQL is appended unchanged to
 * LOCAL_MIGRATIONS as version 4 in `src/db/migrations.ts` (a test
 * pins the two copies identical), and the screen container reads
 * through this store via lib/local-repository.ts.
 *
 * Local DB is the source of truth: list, search, filters and detail
 * read these tables only; catalog deltas apply in the background in
 * one transaction and never overwrite custom exercises.
 */
export const EXERCISES_MIGRATION_VERSION = 4;

export const EXERCISES_MIGRATION_V4_SQL = `
CREATE TABLE IF NOT EXISTS exercises (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  equipment TEXT NOT NULL,
  primary_muscle TEXT NOT NULL,
  secondary_muscles TEXT NOT NULL DEFAULT '[]',
  exercise_type TEXT NOT NULL,
  asset_url TEXT,
  is_custom INTEGER NOT NULL DEFAULT 0,
  owner_user_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  catalog_version INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS exercises_deleted_name_idx
  ON exercises(deleted_at, name);
CREATE INDEX IF NOT EXISTS exercises_equipment_idx
  ON exercises(equipment);
CREATE INDEX IF NOT EXISTS exercises_primary_muscle_idx
  ON exercises(primary_muscle);
CREATE TABLE IF NOT EXISTS catalog_state (
  id INTEGER PRIMARY KEY NOT NULL CHECK (id = 1),
  version INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS exercise_recents (
  exercise_id TEXT PRIMARY KEY NOT NULL REFERENCES exercises(id),
  viewed_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS exercise_image_cache (
  exercise_id TEXT PRIMARY KEY NOT NULL REFERENCES exercises(id),
  asset_url TEXT NOT NULL,
  local_uri TEXT NOT NULL,
  byte_size INTEGER NOT NULL,
  last_accessed_at TEXT NOT NULL
);
`;

/** The expo-sqlite subset this store needs; tests adapt node:sqlite. */
export interface ExercisesSqliteDb {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, params: readonly unknown[]): Promise<unknown>;
  getAllAsync<T>(sql: string, params?: readonly unknown[]): Promise<T[]>;
  getFirstAsync<T>(sql: string, params?: readonly unknown[]): Promise<T | null>;
  /**
   * A transaction on the connection, handing its body the handle that bypasses
   * the connection queue: a statement on the queued connection from inside the
   * transaction would wait for the queue the transaction is holding (#292).
   */
  withTransactionAsync(
    task: (tx: ExercisesSqliteDb) => Promise<void>,
  ): Promise<void>;
}

export interface SqliteExerciseRepository extends ExerciseRepository {
  /** Creates the v4 tables if absent; safe on every launch. */
  ensureSchema(): Promise<void>;
  /**
   * First-launch seed: inserts the bundled catalog only when no
   * catalog rows exist, then records the seed catalog version.
   * Returns how many rows were seeded.
   */
  ensureCatalogSeeded(now: string): Promise<number>;
  catalogVersion(): Promise<number>;
  /** Applies one catalog delta in a transaction; custom rows untouched. */
  applyCatalogDelta(
    delta: CatalogDeltaInput,
    appliedAt: string,
  ): Promise<CatalogDeltaPlan>;
  /**
   * Records a downloaded image file, evicting least-recently-accessed
   * entries over the cap. Returns evicted exercise IDs so the caller
   * can delete their files; an oversized image is not recorded.
   */
  recordCachedImage(
    entry: ExerciseImageCacheEntry,
  ): Promise<{ cached: boolean; evictedExerciseIds: string[] }>;
}

interface ExerciseRow {
  id: string;
  name: string;
  equipment: LocalExercise['equipment'];
  primary_muscle: Muscle;
  secondary_muscles: string;
  exercise_type: LocalExercise['exerciseType'];
  asset_url: string | null;
  is_custom: number;
  owner_user_id: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  catalog_version: number;
}

function rowToExercise(row: ExerciseRow): LocalExercise {
  return {
    id: row.id,
    name: row.name,
    equipment: row.equipment,
    primaryMuscle: row.primary_muscle,
    secondaryMuscles: JSON.parse(row.secondary_muscles) as Muscle[],
    exerciseType: row.exercise_type,
    assetUrl: row.asset_url,
    isCustom: row.is_custom === 1,
    ownerUserId: row.owner_user_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
    catalogVersion: row.catalog_version,
  };
}

const UPSERT_CATALOG_ROW_SQL = `
INSERT INTO exercises (
  id, name, equipment, primary_muscle, secondary_muscles,
  exercise_type, asset_url, is_custom, owner_user_id,
  created_at, updated_at, deleted_at, catalog_version
) VALUES (?, ?, ?, ?, ?, ?, ?, 0, NULL, ?, ?, ?, ?)
ON CONFLICT(id) DO UPDATE SET
  name = excluded.name,
  equipment = excluded.equipment,
  primary_muscle = excluded.primary_muscle,
  secondary_muscles = excluded.secondary_muscles,
  exercise_type = excluded.exercise_type,
  asset_url = excluded.asset_url,
  updated_at = excluded.updated_at,
  deleted_at = excluded.deleted_at,
  catalog_version = excluded.catalog_version
WHERE exercises.is_custom = 0;
`;

function catalogRowParams(row: LocalExercise): unknown[] {
  return [
    row.id,
    row.name,
    row.equipment,
    row.primaryMuscle,
    JSON.stringify(row.secondaryMuscles),
    row.exerciseType,
    row.assetUrl,
    row.createdAt,
    row.updatedAt,
    row.deletedAt,
    row.catalogVersion,
  ];
}

export function createSqliteExerciseRepository(
  db: ExercisesSqliteDb,
): SqliteExerciseRepository {
  async function listAll(handle: ExercisesSqliteDb = db): Promise<LocalExercise[]> {
    const rows = await handle.getAllAsync<ExerciseRow>(
      'SELECT * FROM exercises ORDER BY name COLLATE NOCASE ASC;',
    );
    return rows.map(rowToExercise);
  }

  async function readCatalogVersion(
    handle: ExercisesSqliteDb = db,
  ): Promise<number> {
    const row = await handle.getFirstAsync<{ version: number }>(
      'SELECT version FROM catalog_state WHERE id = 1;',
    );
    return row?.version ?? 0;
  }

  async function writeCatalogVersion(
    version: number,
    now: string,
    handle: ExercisesSqliteDb = db,
  ): Promise<void> {
    await handle.runAsync(
      `INSERT INTO catalog_state (id, version, updated_at) VALUES (1, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         version = MAX(catalog_state.version, excluded.version),
         updated_at = excluded.updated_at;`,
      [version, now],
    );
  }

  return {
    async ensureSchema() {
      await db.execAsync(EXERCISES_MIGRATION_V4_SQL);
    },

    async ensureCatalogSeeded(now) {
      let seeded = 0;
      await db.withTransactionAsync(async (tx) => {
        const existing = await listAll(tx);
        const plan = planCatalogSeed(existing, CATALOG_SEED);
        for (const row of plan) {
          await tx.runAsync(UPSERT_CATALOG_ROW_SQL, catalogRowParams(row));
        }
        seeded = plan.length;
        if (seeded > 0) {
          await writeCatalogVersion(CATALOG_SEED_VERSION, now, tx);
        }
      });
      return seeded;
    },

    catalogVersion: readCatalogVersion,

    async applyCatalogDelta(delta, appliedAt) {
      let plan: CatalogDeltaPlan | undefined;
      await db.withTransactionAsync(async (tx) => {
        const existing = await listAll(tx);
        // Stale/duplicate deltas no-op against the stored version.
        plan = planCatalogDelta(existing, delta, await readCatalogVersion(tx));
        for (const row of plan.upserts) {
          await tx.runAsync(UPSERT_CATALOG_ROW_SQL, catalogRowParams(row));
        }
        for (const id of plan.deleteIds) {
          // Tombstone catalog rows only; a custom row with the same ID
          // is never deleted by a catalog delta.
          await tx.runAsync(
            `UPDATE exercises
             SET deleted_at = ?, updated_at = ?
             WHERE id = ? AND is_custom = 0;`,
            [appliedAt, appliedAt, id],
          );
        }
        await writeCatalogVersion(plan.nextVersion, appliedAt, tx);
      });
      return plan!;
    },

    async list(ownerUserId) {
      const rows = await db.getAllAsync<ExerciseRow>(
        `SELECT * FROM exercises
         WHERE is_custom = 0 OR owner_user_id IS ?
         ORDER BY name COLLATE NOCASE ASC;`,
        [ownerUserId],
      );
      return rows.map(rowToExercise);
    },

    async recents(ownerUserId): Promise<ExerciseRecents> {
      // exercise_recents has no owner column (v4): catalog recents are
      // device-global, but a foreign custom row's recent never surfaces.
      const rows = await db.getAllAsync<{
        exercise_id: string;
        viewed_at: string;
      }>(
        `SELECT r.exercise_id, r.viewed_at
         FROM exercise_recents r
         JOIN exercises e ON e.id = r.exercise_id
         WHERE e.is_custom = 0 OR e.owner_user_id IS ?;`,
        [ownerUserId],
      );
      return Object.fromEntries(
        rows.map((row) => [row.exercise_id, row.viewed_at]),
      );
    },

    async createCustom(exercise) {
      if (!exercise.isCustom) throw new Error('not-custom');
      await db.runAsync(
        `INSERT INTO exercises (
           id, name, equipment, primary_muscle, secondary_muscles,
           exercise_type, asset_url, is_custom, owner_user_id,
           created_at, updated_at, deleted_at, catalog_version
         ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, 0);`,
        [
          exercise.id,
          exercise.name,
          exercise.equipment,
          exercise.primaryMuscle,
          JSON.stringify(exercise.secondaryMuscles),
          exercise.exerciseType,
          exercise.assetUrl,
          exercise.ownerUserId,
          exercise.createdAt,
          exercise.updatedAt,
          exercise.deletedAt,
        ],
      );
    },

    async recordView(exerciseId, viewedAt) {
      await db.runAsync(
        `INSERT INTO exercise_recents (exercise_id, viewed_at) VALUES (?, ?)
         ON CONFLICT(exercise_id) DO UPDATE SET viewed_at = excluded.viewed_at;`,
        [exerciseId, viewedAt],
      );
    },

    async cachedImageUri(exercise, accessedAt) {
      const row = await db.getFirstAsync<{
        exercise_id: string;
        asset_url: string;
        local_uri: string;
        byte_size: number;
        last_accessed_at: string;
      }>('SELECT * FROM exercise_image_cache WHERE exercise_id = ?;', [
        exercise.id,
      ]);
      if (!row) return null;
      const uri = cachedImageUri(
        {
          exerciseId: row.exercise_id,
          assetUrl: row.asset_url,
          localUri: row.local_uri,
          byteSize: row.byte_size,
          lastAccessedAt: row.last_accessed_at,
        },
        exercise.assetUrl,
      );
      if (uri !== null && accessedAt) {
        await db.runAsync(
          'UPDATE exercise_image_cache SET last_accessed_at = ? WHERE exercise_id = ?;',
          [accessedAt, exercise.id],
        );
      }
      return uri;
    },

    async recordCachedImage(entry) {
      const rows = await db.getAllAsync<{
        exercise_id: string;
        asset_url: string;
        local_uri: string;
        byte_size: number;
        last_accessed_at: string;
      }>('SELECT * FROM exercise_image_cache;');
      const existing: ExerciseImageCacheEntry[] = rows.map((row) => ({
        exerciseId: row.exercise_id,
        assetUrl: row.asset_url,
        localUri: row.local_uri,
        byteSize: row.byte_size,
        lastAccessedAt: row.last_accessed_at,
      }));
      const plan = planImageCacheEviction(existing, {
        exerciseId: entry.exerciseId,
        byteSize: entry.byteSize,
      });
      if (!plan.cacheIncoming) {
        return { cached: false, evictedExerciseIds: [] };
      }
      await db.withTransactionAsync(async (tx) => {
        for (const id of plan.evictExerciseIds) {
          await tx.runAsync(
            'DELETE FROM exercise_image_cache WHERE exercise_id = ?;',
            [id],
          );
        }
        await tx.runAsync(
          `INSERT INTO exercise_image_cache (
             exercise_id, asset_url, local_uri, byte_size, last_accessed_at
           ) VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(exercise_id) DO UPDATE SET
             asset_url = excluded.asset_url,
             local_uri = excluded.local_uri,
             byte_size = excluded.byte_size,
             last_accessed_at = excluded.last_accessed_at;`,
          [
            entry.exerciseId,
            entry.assetUrl,
            entry.localUri,
            entry.byteSize,
            entry.lastAccessedAt,
          ],
        );
      });
      return { cached: true, evictedExerciseIds: plan.evictExerciseIds };
    },
  };
}
