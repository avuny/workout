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
];

export interface MigrationDb {
  execAsync(sql: string): Promise<void>;
  getFirstAsync<T>(sql: string): Promise<T | null>;
}

/** Applies pending migrations in order; preserves existing data on upgrade. */
export async function applyLocalMigrations(db: MigrationDb): Promise<number> {
  await db.execAsync('CREATE TABLE IF NOT EXISTS _migrations (version INTEGER PRIMARY KEY NOT NULL);');
  const row = await db.getFirstAsync<{ version: number | null }>('SELECT MAX(version) AS version FROM _migrations;');
  let current = row?.version ?? 0;
  for (const migration of LOCAL_MIGRATIONS) {
    if (migration.version <= current) continue;
    await db.execAsync(migration.sql);
    await db.execAsync(`INSERT INTO _migrations (version) VALUES (${migration.version});`);
    current = migration.version;
  }
  return current;
}
