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
    // Slice 4 custom exercises; allocated v7 on sync #18.
    version: 7,
    sql: `
CREATE TABLE IF NOT EXISTS exercises (
  id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL, equipment TEXT NOT NULL,
  primary_muscle TEXT NOT NULL, secondary_muscles TEXT NOT NULL DEFAULT '[]',
  exercise_type TEXT NOT NULL DEFAULT 'strength', photo_uri TEXT,
  is_custom INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
);`,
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
