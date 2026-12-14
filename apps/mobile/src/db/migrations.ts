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
    // Workout templates (Slice 6, #14). Version v6 was allocated to
    // agent-021 by avuny on sync issue #18 (comment 7648615402: 019
    // v4, 020 v5, 021 v6); SQL appended unchanged from the staged
    // WORKOUT_TEMPLATES_MIGRATION_V6_SQL in the workout-templates
    // slice under the C-for-wiring grant (#18 comment 7670264506).
    // Foreign keys reference `exercises` (v4, agent-019), so this
    // append must not merge ahead of v4/v5; merge order is
    // v3 -> v4 -> v5 -> v6 -> v7. The per-version runner fix is
    // agent-019's (draft PR #31); this branch keeps the current
    // runner so the append rebases onto theirs.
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
