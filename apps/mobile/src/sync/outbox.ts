/**
 * Sync foundation (Slice 8, issue #16): durable local outbox.
 *
 * Change capture is done by SQLite triggers on the synced tables, so
 * every local write records its outbox entry in the same transaction
 * as the write itself — no repository can forget to enqueue, and a
 * rolled-back write records nothing. Entries survive restarts (they
 * are rows in the local DB, the source of truth), deletes record
 * `delete` tombstones carrying the last row snapshot, and each entry's
 * idempotency key is generated once at record time and persisted, so
 * a later push retry reuses the exact same key.
 *
 * Foundation only: nothing is sent anywhere. The push/pull slices
 * drain this outbox behind the entitlement gate (#15); until then the
 * app stays fully local. Catalog exercise rows and shipped example
 * templates (with their children) are app/server content and
 * excluded; auth/session/cache/locale writes are
 * not synced entities. `sync_state.applying_remote` lets the future
 * pull slice apply remote rows without echoing them back here.
 *
 * Migration version: v8, allocated to the sync foundation by avuny
 * on sync issue #18 (comment 7733336048; #15 takes the next free
 * version). LOCAL_MIGRATIONS appends this SQL unchanged by
 * reference.
 */

export interface SyncedEntity {
  /** Outbox entity_type; also the local table name. */
  table: string;
  columns: readonly string[];
  /** Column carrying the owner, when the table has one. */
  ownerColumn: string | null;
  /** Extra trigger guard, e.g. custom exercises only. */
  rowGuard: ((row: 'NEW' | 'OLD') => string) | null;
}

export const SYNCED_ENTITIES: readonly SyncedEntity[] = [
  {
    table: 'exercises',
    columns: [
      'id', 'name', 'equipment', 'primary_muscle', 'secondary_muscles',
      'exercise_type', 'asset_url', 'is_custom', 'owner_user_id',
      'created_at', 'updated_at', 'deleted_at', 'catalog_version',
    ],
    ownerColumn: 'owner_user_id',
    // Catalog rows arrive from the server (Slice 3 delta); only the
    // user's own custom exercises are local writes to sync.
    rowGuard: (row) => `${row}.is_custom = 1`,
  },
  {
    table: 'workouts',
    columns: [
      'id', 'created_at', 'updated_at', 'deleted_at', 'owner_user_id',
      'source_template_id', 'title', 'notes', 'status', 'started_at',
      'finished_at', 'rest_ends_at', 'rest_duration_seconds',
    ],
    ownerColumn: 'owner_user_id',
    rowGuard: null,
  },
  {
    table: 'workout_exercises',
    columns: [
      'id', 'created_at', 'updated_at', 'deleted_at', 'workout_id',
      'exercise_id', 'position', 'rest_seconds', 'notes',
    ],
    ownerColumn: null,
    rowGuard: null,
  },
  {
    table: 'workout_sets',
    columns: [
      'id', 'created_at', 'updated_at', 'deleted_at',
      'workout_exercise_id', 'position', 'weight_kg', 'reps',
      'duration_seconds', 'distance_meters', 'completed_at',
    ],
    ownerColumn: null,
    rowGuard: null,
  },
  {
    table: 'workout_templates',
    columns: [
      'id', 'owner_user_id', 'is_example', 'title', 'notes',
      'created_at', 'updated_at', 'deleted_at',
    ],
    ownerColumn: 'owner_user_id',
    // Shipped example templates are app content, not user data —
    // same exclusion as catalog exercises.
    rowGuard: (row) => `${row}.is_example = 0`,
  },
  {
    table: 'workout_template_exercises',
    columns: [
      'id', 'template_id', 'exercise_id', 'position', 'rest_seconds',
      'notes', 'created_at', 'updated_at', 'deleted_at',
    ],
    ownerColumn: null,
    // Child of an example template is app content too. NOT EXISTS
    // (rather than EXISTS non-example) so a hard-delete tombstone is
    // still captured if the parent row is already gone.
    rowGuard: (row) =>
      `NOT EXISTS (SELECT 1 FROM workout_templates t
        WHERE t.id = ${row}.template_id AND t.is_example = 1)`,
  },
  {
    table: 'workout_template_sets',
    columns: [
      'id', 'template_exercise_id', 'position', 'weight_kg', 'reps',
      'duration_seconds', 'distance_meters', 'created_at', 'updated_at',
      'deleted_at',
    ],
    ownerColumn: null,
    rowGuard: (row) =>
      `NOT EXISTS (SELECT 1 FROM workout_template_exercises te
        JOIN workout_templates t ON t.id = te.template_id
        WHERE te.id = ${row}.template_exercise_id AND t.is_example = 1)`,
  },
];

const IDEMPOTENCY_KEY_SQL =
  "lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-' ||" +
  " lower(hex(randomblob(2))) || '-' || lower(hex(randomblob(2))) || '-' ||" +
  ' lower(hex(randomblob(6)))';
const NOW_SQL = "strftime('%Y-%m-%dT%H:%M:%fZ', 'now')";
const NOT_APPLYING_REMOTE =
  '(SELECT applying_remote FROM sync_state WHERE id = 1) = 0';

function payloadSql(entity: SyncedEntity, row: 'NEW' | 'OLD'): string {
  const pairs = entity.columns
    .map((column) => `'${column}', ${row}.${column}`)
    .join(', ');
  return `json_object(${pairs})`;
}

function guardSql(entity: SyncedEntity, row: 'NEW' | 'OLD'): string {
  return entity.rowGuard
    ? `${NOT_APPLYING_REMOTE} AND ${entity.rowGuard(row)}`
    : NOT_APPLYING_REMOTE;
}

function triggerSql(entity: SyncedEntity): string {
  const owner = (row: 'NEW' | 'OLD') =>
    entity.ownerColumn ? `${row}.${entity.ownerColumn}` : 'NULL';
  const insert = (row: 'NEW' | 'OLD', operation: string) => `
  INSERT INTO sync_outbox
    (id, entity_type, entity_id, operation, payload, owner_user_id, created_at)
  VALUES
    (${IDEMPOTENCY_KEY_SQL}, '${entity.table}', ${row}.id, ${operation},
     ${payloadSql(entity, row)}, ${owner(row)}, ${NOW_SQL});`;
  const upsertOrTombstone =
    "CASE WHEN NEW.deleted_at IS NOT NULL THEN 'delete' ELSE 'upsert' END";
  return `
CREATE TRIGGER IF NOT EXISTS sync_outbox_${entity.table}_insert
AFTER INSERT ON ${entity.table}
WHEN ${guardSql(entity, 'NEW')}
BEGIN${insert('NEW', upsertOrTombstone)}
END;
CREATE TRIGGER IF NOT EXISTS sync_outbox_${entity.table}_update
AFTER UPDATE ON ${entity.table}
WHEN ${guardSql(entity, 'NEW')}
BEGIN${insert('NEW', upsertOrTombstone)}
END;
CREATE TRIGGER IF NOT EXISTS sync_outbox_${entity.table}_delete
AFTER DELETE ON ${entity.table}
WHEN ${guardSql(entity, 'OLD')}
BEGIN${insert('OLD', "'delete'")}
END;`;
}

/**
 * Migration v8 SQL for the sync foundation, appended unchanged to
 * LOCAL_MIGRATIONS (see db/migrations.ts).
 */
export const SYNC_FOUNDATION_MIGRATION_SQL = `
CREATE TABLE IF NOT EXISTS sync_state (
  id INTEGER PRIMARY KEY NOT NULL CHECK (id = 1),
  applying_remote INTEGER NOT NULL DEFAULT 0,
  pull_cursor TEXT,
  updated_at TEXT NOT NULL
);
INSERT OR IGNORE INTO sync_state (id, applying_remote, pull_cursor, updated_at)
  VALUES (1, 0, NULL, ${NOW_SQL});
CREATE TABLE IF NOT EXISTS sync_outbox (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  id TEXT NOT NULL UNIQUE,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  operation TEXT NOT NULL CHECK (operation IN ('upsert', 'delete')),
  payload TEXT NOT NULL,
  owner_user_id TEXT,
  created_at TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  acked_at TEXT
);
CREATE INDEX IF NOT EXISTS sync_outbox_pending_idx
  ON sync_outbox(acked_at, seq);
CREATE INDEX IF NOT EXISTS sync_outbox_entity_idx
  ON sync_outbox(entity_type, entity_id, seq);
${SYNCED_ENTITIES.map(triggerSql).join('\n')}
`;

export type OutboxOperation = 'upsert' | 'delete';

export interface OutboxEntry {
  seq: number;
  /** Idempotency key: generated once, persisted, reused on retry. */
  id: string;
  entityType: string;
  entityId: string;
  operation: OutboxOperation;
  /** Row snapshot (snake_case columns) as recorded at write time. */
  payload: Record<string, unknown>;
  ownerUserId: string | null;
  createdAt: string;
  attempts: number;
  lastError: string | null;
  ackedAt: string | null;
}

/** Minimal expo-sqlite-shaped surface, same as the feature stores. */
export interface OutboxDb {
  runAsync(sql: string, params: readonly unknown[]): Promise<unknown>;
  getAllAsync<T>(sql: string, params?: readonly unknown[]): Promise<T[]>;
  getFirstAsync<T>(sql: string, params?: readonly unknown[]): Promise<T | null>;
}

interface OutboxRow {
  seq: number;
  id: string;
  entity_type: string;
  entity_id: string;
  operation: OutboxOperation;
  payload: string;
  owner_user_id: string | null;
  created_at: string;
  attempts: number;
  last_error: string | null;
  acked_at: string | null;
}

function toEntry(row: OutboxRow): OutboxEntry {
  return {
    seq: row.seq,
    id: row.id,
    entityType: row.entity_type,
    entityId: row.entity_id,
    operation: row.operation,
    payload: JSON.parse(row.payload) as Record<string, unknown>,
    ownerUserId: row.owner_user_id,
    createdAt: row.created_at,
    attempts: row.attempts,
    lastError: row.last_error,
    ackedAt: row.acked_at,
  };
}

/**
 * Pending entries in record order — the push slice drains these.
 * Filtered to SYNCED_ENTITIES: a row with any other entity_type
 * (corruption, or a future version's table read by an older build)
 * can never be accepted by the sync contract, so it stays pending
 * for inspection instead of being pushed, rejected, and blocking
 * the head of the drain order forever. `countPendingOutbox` still
 * counts it, so it is not silently lost.
 */
export async function listPendingOutbox(
  db: OutboxDb,
  limit = 100,
): Promise<OutboxEntry[]> {
  const tables = SYNCED_ENTITIES.map((e) => `'${e.table}'`).join(', ');
  const rows = await db.getAllAsync<OutboxRow>(
    `SELECT * FROM sync_outbox
     WHERE acked_at IS NULL AND entity_type IN (${tables})
     ORDER BY seq ASC LIMIT ?;`,
    [limit],
  );
  return rows.map(toEntry);
}

export async function countPendingOutbox(db: OutboxDb): Promise<number> {
  const row = await db.getFirstAsync<{ n: number }>(
    'SELECT COUNT(*) AS n FROM sync_outbox WHERE acked_at IS NULL;',
  );
  return row?.n ?? 0;
}

/** Mark entries the server accepted; acked rows stay as the audit trail. */
export async function ackOutboxEntries(
  db: OutboxDb,
  ids: readonly string[],
  ackedAt: string,
): Promise<void> {
  for (const id of ids) {
    await db.runAsync(
      'UPDATE sync_outbox SET acked_at = ? WHERE id = ? AND acked_at IS NULL;',
      [ackedAt, id],
    );
  }
}

/** Record a failed push attempt; the idempotency key does not change. */
export async function recordOutboxAttempt(
  db: OutboxDb,
  id: string,
  error: string,
): Promise<void> {
  await db.runAsync(
    `UPDATE sync_outbox SET attempts = attempts + 1, last_error = ?
     WHERE id = ?;`,
    [error, id],
  );
}

/**
 * Run `apply` with outbox capture suppressed, for the future pull
 * slice applying remote rows. The flag is a row in the same DB, so
 * triggers see it inside the caller's transaction.
 */
export async function withRemoteApply<T>(
  db: OutboxDb,
  apply: () => Promise<T>,
): Promise<T> {
  await db.runAsync(
    'UPDATE sync_state SET applying_remote = 1 WHERE id = 1;',
    [],
  );
  try {
    return await apply();
  } finally {
    await db.runAsync(
      'UPDATE sync_state SET applying_remote = 0 WHERE id = 1;',
      [],
    );
  }
}
