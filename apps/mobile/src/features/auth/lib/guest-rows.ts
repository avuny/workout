import type { GuestEntityType } from '@avuny/workout-contracts';

/**
 * Guest rows the claim path touches (#7). Every table a guest can create rows in
 * is described once here, so a new guest-owned table is one line rather than a
 * second hand-written loader. The loaders are owner-scoped: only rows with no
 * owner are the guest's, so a previous account's rows on a shared device are
 * never sent to the claim endpoint. The SQL is plain and the connection is
 * injectable, so a real SQLite engine drives it in tests.
 */
export interface GuestRowsDb {
  getAllAsync<T>(sql: string, ...params: Array<string | number>): Promise<T[]>;
  runAsync(sql: string, ...params: Array<string | number>): Promise<unknown>;
}

type GuestTable = {
  /** Table name from LOCAL_MIGRATIONS; interpolated into SQL, never user input. */
  table: string;
  type: GuestEntityType;
  /**
   * Which rows on this table can be a guest's, as a SQL constant. A catalog
   * table holds server rows too (`exercises.is_custom`), and a template table
   * holds the shipped examples (`workout_templates.is_example`), so only the
   * guest's own rows are loaded and re-owned.
   */
  guestRowFilter?: string;
};

export const GUEST_TABLES: readonly GuestTable[] = [
  { table: 'exercises', type: 'exercise', guestRowFilter: 'is_custom = 1' },
  { table: 'workouts', type: 'workout' },
  { table: 'workout_templates', type: 'workout_template', guestRowFilter: 'is_example = 0' },
];

export type GuestOwnedRow = { type: GuestEntityType; id: string; updatedAt: string };

/** SQLite's default host-parameter limit is 999; stay well under it per statement. */
const REOWN_CHUNK = 400;

/** The app's local DB, loaded lazily so this module stays importable in tests. */
async function localDb(): Promise<GuestRowsDb> {
  const { getLocalSqlite } = await import('../../../db/client');
  return getLocalSqlite();
}

/** A table from GUEST_TABLES may not exist yet in an older local schema. */
async function tableExists(conn: GuestRowsDb, table: string): Promise<boolean> {
  const found = await conn.getAllAsync<{ ok: number }>(
    `SELECT 1 AS ok FROM sqlite_master WHERE type = 'table' AND name = ?`,
    table,
  );
  return found.length > 0;
}

function chunks<T>(values: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let start = 0; start < values.length; start += size) out.push(values.slice(start, start + size));
  return out;
}

/**
 * Rows a guest owns locally, typed by table. Catalog rows come from the server,
 * so only custom rows on a catalog table count as the guest's.
 */
export async function loadGuestOwnedRows(db?: GuestRowsDb): Promise<GuestOwnedRow[]> {
  const conn = db ?? (await localDb());
  const rows: GuestOwnedRow[] = [];
  for (const spec of GUEST_TABLES) {
    if (!(await tableExists(conn, spec.table))) continue;
    const filter = spec.guestRowFilter ? `${spec.guestRowFilter} AND ` : '';
    const found = await conn.getAllAsync<{ id: string; updatedAt: string }>(
      `SELECT id, updated_at AS updatedAt FROM ${spec.table}
       WHERE ${filter}deleted_at IS NULL AND owner_user_id IS NULL
       ORDER BY updated_at, id`,
    );
    rows.push(...found.map((row) => ({ type: spec.type, id: row.id, updatedAt: row.updatedAt })));
  }
  return rows;
}

async function hasActiveWorkout(conn: GuestRowsDb, userId: string): Promise<boolean> {
  const found = await conn.getAllAsync<{ ok: number }>(
    `SELECT 1 AS ok FROM workouts
     WHERE owner_user_id = ? AND status = 'active' AND deleted_at IS NULL LIMIT 1`,
    userId,
  );
  return found.length > 0;
}

/**
 * After the server records ownership, the same rows carry the new account as
 * their local owner, so they stay visible instead of disappearing the moment the
 * guest signs up. `updated_at` is deliberately untouched: it stays the row's real
 * local write time, and the claim ledger, not a bumped timestamp, says who owns
 * it. One exception, documented rather than silent: an account holds at most one
 * active workout, so a guest's still-active workout is left unowned when the
 * account already has one, and the finished rows migrate regardless.
 */
export async function ownClaimedRows(
  userId: string,
  claimed: ReadonlyArray<{ type: GuestEntityType; clientId: string }>,
  db?: GuestRowsDb,
): Promise<void> {
  if (claimed.length === 0) return;
  const conn = db ?? (await localDb());
  for (const spec of GUEST_TABLES) {
    const ids = claimed.filter((entry) => entry.type === spec.type).map((entry) => entry.clientId);
    if (ids.length === 0 || !(await tableExists(conn, spec.table))) continue;
    const filter = spec.guestRowFilter ? `${spec.guestRowFilter} AND ` : '';
    const guard =
      spec.table === 'workouts' && (await hasActiveWorkout(conn, userId)) ? " AND status <> 'active'" : '';
    for (const chunk of chunks(ids, REOWN_CHUNK)) {
      const placeholders = chunk.map(() => '?').join(', ');
      await conn.runAsync(
        `UPDATE ${spec.table} SET owner_user_id = ?
         WHERE ${filter}owner_user_id IS NULL${guard} AND id IN (${placeholders})`,
        userId,
        ...chunk,
      );
    }
  }
}
