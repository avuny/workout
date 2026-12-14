/**
 * Guest rows the claim path touches (#7). The loader is owner-scoped: only rows
 * with no owner are the guest's, so a previous account's custom rows on a shared
 * device are never sent to the claim endpoint. The SQL is plain and the
 * connection is injectable, so a real SQLite engine drives it in tests.
 */
export interface GuestRowsDb {
  getAllAsync<T>(sql: string, ...params: Array<string | number>): Promise<T[]>;
  runAsync(sql: string, ...params: Array<string | number>): Promise<unknown>;
}

/** The app's local DB, loaded lazily so this module stays importable in tests. */
async function localDb(): Promise<GuestRowsDb> {
  const { getLocalSqlite } = await import('../../../db/client');
  return getLocalSqlite();
}

export type GuestOwnedRow = { id: string; updatedAt: string };

const GUEST_OWNED_SQL = `
SELECT id, updated_at AS updatedAt
FROM exercises
WHERE is_custom = 1 AND deleted_at IS NULL AND owner_user_id IS NULL
ORDER BY updated_at, id
`;

/** SQLite's default host-parameter limit is 999; stay well under it per statement. */
const REOWN_CHUNK = 400;

/** Rows a guest owns locally, as claim entries. Catalog rows come from the server, not the guest. */
export async function loadGuestOwnedRows(db?: GuestRowsDb): Promise<GuestOwnedRow[]> {
  const conn = db ?? (await localDb());
  return conn.getAllAsync<GuestOwnedRow>(GUEST_OWNED_SQL);
}

/**
 * After the server records ownership, the same rows carry the new account as
 * their local owner, so they stay visible in Exercises instead of disappearing
 * the moment the guest signs up. `updated_at` is deliberately untouched: it is
 * the row's real local write time, and the claim ledger - not a bumped
 * timestamp - is what says who owns the row.
 */
export async function ownClaimedRows(
  userId: string,
  clientIds: string[],
  db?: GuestRowsDb,
): Promise<void> {
  if (clientIds.length === 0) return;
  const conn = db ?? (await localDb());
  for (let start = 0; start < clientIds.length; start += REOWN_CHUNK) {
    const chunk = clientIds.slice(start, start + REOWN_CHUNK);
    const placeholders = chunk.map(() => '?').join(', ');
    await conn.runAsync(
      `UPDATE exercises SET owner_user_id = ?
       WHERE is_custom = 1 AND owner_user_id IS NULL AND id IN (${placeholders})`,
      userId,
      ...chunk,
    );
  }
}
