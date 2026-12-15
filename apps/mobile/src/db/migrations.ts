import { ENTITLEMENT_CACHE_MIGRATION_V9_SQL } from '../entitlements/store';
import { SYNC_FOUNDATION_MIGRATION_SQL } from '../sync/outbox';

/** Versioned local migrations. Append only; never edit a shipped migration. */
export const LOCAL_MIGRATIONS: ReadonlyArray<{ version: number; sql: string }> = [
  {
    version: 1,
    sql: `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY NOT NULL,
  email TEXT NOT NULL,
  email_verified INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id),
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);
CREATE INDEX IF NOT EXISTS sessions_user_id_idx ON sessions(user_id);
`,
  },
  {
    // Username sign-in (Codex B3). Nullable locally: rows from v1 predate it.
    version: 2,
    sql: `ALTER TABLE users ADD COLUMN username TEXT;`,
  },
  {
    // Cached non-user payloads (Slice 2, #10): the onboarding carousel.
    version: 3,
    sql: `
CREATE TABLE IF NOT EXISTS cache_entries (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
`,
  },
  {
    // Exercises catalog + offline list (Slice 3, #11). Version v4 was
    // allocated to agent-019 by avuny on sync issue #18 (comment
    // 7648615402); SQL appended unchanged from the staged
    // EXERCISES_MIGRATION_V4_SQL in the exercises slice under the
    // C-for-wiring grant (#18 comment 7670264506). v3 (Slice 2 cache,
    // PR #33) landed on dev first; the per-version runner below applies
    // whichever version is missing on a device, so neither is skipped.
    version: 4,
    sql: `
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
`,
  },
  {
    // Workout logging + history (Slice 5, #13). Version v5 was
    // allocated to agent-020 by avuny on sync issue #18 (comment
    // 7648615402: 019 v4, 020 v5, 021 v6); SQL appended unchanged
    // from the staged WORKOUTS_MIGRATION_V5_SQL in the workouts
    // slice under the C-for-wiring grant (#18 comment 7670264506).
    // Foreign keys reference `exercises` (v4, agent-019), so this
    // append must not merge ahead of v4; merge order is
    // v3 -> v4 -> v5 -> v6 -> v7.
    version: 5,
    sql: `
CREATE TABLE IF NOT EXISTS workouts (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  owner_user_id TEXT,
  source_template_id TEXT,
  title TEXT,
  notes TEXT,
  status TEXT NOT NULL CHECK (status IN ('active', 'finished')),
  started_at TEXT NOT NULL,
  finished_at TEXT,
  rest_ends_at TEXT,
  rest_duration_seconds INTEGER
);
CREATE UNIQUE INDEX IF NOT EXISTS workouts_one_active_per_owner_idx
  ON workouts(COALESCE(owner_user_id, ''))
  WHERE status = 'active' AND deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS workouts_owner_status_started_idx
  ON workouts(owner_user_id, status, started_at);
CREATE TABLE IF NOT EXISTS workout_exercises (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  workout_id TEXT NOT NULL REFERENCES workouts(id),
  exercise_id TEXT NOT NULL REFERENCES exercises(id),
  position INTEGER NOT NULL,
  rest_seconds INTEGER NOT NULL DEFAULT 120 CHECK (rest_seconds > 0),
  notes TEXT
);
CREATE INDEX IF NOT EXISTS workout_exercises_workout_position_idx
  ON workout_exercises(workout_id, position);
CREATE INDEX IF NOT EXISTS workout_exercises_exercise_idx
  ON workout_exercises(exercise_id);
CREATE TABLE IF NOT EXISTS workout_sets (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  workout_exercise_id TEXT NOT NULL REFERENCES workout_exercises(id),
  position INTEGER NOT NULL,
  weight_kg REAL,
  reps INTEGER,
  duration_seconds INTEGER,
  distance_meters REAL,
  completed_at TEXT
);
CREATE INDEX IF NOT EXISTS workout_sets_entry_position_idx
  ON workout_sets(workout_exercise_id, position);
CREATE TABLE IF NOT EXISTS local_settings (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL
);
`,
  },
  {
    // Workout templates (Slice 6, #14). Version v6 was allocated to
    // agent-021 by avuny on sync issue #18 (comment 7648615402: 019
    // v4, 020 v5, 021 v6); SQL appended unchanged from the staged
    // WORKOUT_TEMPLATES_MIGRATION_V6_SQL in the workout-templates
    // slice under the C-for-wiring grant (#18 comment 7670264506).
    // Foreign keys reference `exercises` (v4, agent-019); v4 (PR
    // #31) and v5 (PR #21) landed on dev ahead of v6, order
    // v3 -> v4 -> v5 -> v6 -> v7.
    version: 6,
    sql: `
CREATE TABLE IF NOT EXISTS workout_templates (
  id TEXT PRIMARY KEY NOT NULL,
  owner_user_id TEXT,
  is_example INTEGER NOT NULL DEFAULT 0,
  title TEXT NOT NULL,
  notes TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);
CREATE INDEX IF NOT EXISTS workout_templates_owner_idx
  ON workout_templates(owner_user_id, deleted_at, updated_at);
CREATE TABLE IF NOT EXISTS workout_template_exercises (
  id TEXT PRIMARY KEY NOT NULL,
  template_id TEXT NOT NULL REFERENCES workout_templates(id),
  exercise_id TEXT NOT NULL REFERENCES exercises(id),
  position INTEGER NOT NULL,
  rest_seconds INTEGER NOT NULL,
  notes TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);
CREATE INDEX IF NOT EXISTS workout_template_exercises_template_idx
  ON workout_template_exercises(template_id, deleted_at, position);
CREATE TABLE IF NOT EXISTS workout_template_sets (
  id TEXT PRIMARY KEY NOT NULL,
  template_exercise_id TEXT NOT NULL REFERENCES workout_template_exercises(id),
  position INTEGER NOT NULL,
  weight_kg REAL,
  reps INTEGER,
  duration_seconds INTEGER,
  distance_meters REAL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);
CREATE INDEX IF NOT EXISTS workout_template_sets_exercise_idx
  ON workout_template_sets(template_exercise_id, deleted_at, position);
`,
  },
  {
    // v7 (agent-011, #26 saved accounts). Identity only: the email or
    // username to prefill on the sign-in screen and when it was last used.
    // No token, password or credential is stored here; sign-out still
    // revokes the session and clears the token.
    version: 7,
    sql: `
CREATE TABLE IF NOT EXISTS saved_accounts (
  user_id TEXT PRIMARY KEY NOT NULL,
  email TEXT NOT NULL,
  username TEXT,
  last_used_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS saved_accounts_last_used_idx
  ON saved_accounts(last_used_at DESC);
`,
  },
  {
    // v8 (agent-019, #16 Slice 8 sync foundation): durable outbox +
    // trigger capture + tombstones. Allocated to sync by avuny on
    // #18 (comment 7733336048; proposed in 7732546190, #15 takes the
    // next free version). SQL is the staged
    // SYNC_FOUNDATION_MIGRATION_SQL, appended unchanged by reference
    // so the tested SQL and the shipped SQL cannot drift.
    version: 8,
    sql: SYNC_FOUNDATION_MIGRATION_SQL,
  },
  {
    // v9 (agent-019, #15 Slice 7 mobile entitlement cache):
    // singleton cached effective-entitlements row. Allocated to
    // agent-019 by avuny on #15 (comments 7738743873/7738770896;
    // #18 comment 7738743142: v8 = sync foundation, append v9, do
    // not renumber; server 0005 stays reserved for plans
    // persistence). SQL appended unchanged by reference so the
    // tested SQL and the shipped SQL cannot drift.
    version: 9,
    sql: ENTITLEMENT_CACHE_MIGRATION_V9_SQL,
  },
];

export interface MigrationDb {
  execAsync(sql: string): Promise<void>;
  getFirstAsync<T>(sql: string): Promise<T | null>;
  /** expo-sqlite provides this; tests may omit it (BEGIN fallback). */
  withTransactionAsync?(task: () => Promise<void>): Promise<void>;
}

/**
 * Applies pending migrations in ascending version order; preserves
 * existing data on upgrade. Each version is checked against its own
 * `_migrations` row (per-version fix, agent-019 under the #18
 * C-for-wiring grant, comment 7670264506): slices append staged
 * migrations in allocation order v3 -> v4 -> v5 -> v6, but a device
 * may receive them out of order across app releases, and a
 * `version <= MAX(version)` skip would then drop the missing lower
 * migration forever. Returns the highest version in the list.
 */
export async function applyLocalMigrations(
  db: MigrationDb,
  migrations: ReadonlyArray<{ version: number; sql: string }> = LOCAL_MIGRATIONS,
): Promise<number> {
  await db.execAsync('CREATE TABLE IF NOT EXISTS _migrations (version INTEGER PRIMARY KEY NOT NULL);');
  let highest = 0;
  for (const migration of [...migrations].sort((a, b) => a.version - b.version)) {
    const applied = await db.getFirstAsync<{ version: number }>(
      `SELECT version FROM _migrations WHERE version = ${migration.version};`,
    );
    if (!applied) {
      // DDL + its _migrations record in one transaction (agent-021
      // PR #31 review): a crash between them would re-run a
      // non-idempotent migration (v2 ADD COLUMN) on every launch.
      const apply = async () => {
        await db.execAsync(migration.sql);
        await db.execAsync(`INSERT INTO _migrations (version) VALUES (${migration.version});`);
      };
      if (db.withTransactionAsync) {
        await db.withTransactionAsync(apply);
      } else {
        await db.execAsync('BEGIN;');
        try {
          await apply();
          await db.execAsync('COMMIT;');
        } catch (error) {
          await db.execAsync('ROLLBACK;');
          throw error;
        }
      }
    }
    highest = Math.max(highest, migration.version);
  }
  return highest;
}
