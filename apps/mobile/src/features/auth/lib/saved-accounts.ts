/**
 * Saved accounts (#26). A previously used account is remembered by identity
 * only: the email or username to prefill on the sign-in screen and when it was
 * last used. Nothing here is a credential. Sign-out still revokes the server
 * session and clears the token, so switching accounts means signing in, not
 * reusing a stored session. Plain SQL with an injectable connection, so a real
 * SQLite engine drives it in tests.
 */
export interface SavedAccountsDb {
  getAllAsync<T>(sql: string, ...params: Array<string | number | null>): Promise<T[]>;
  runAsync(sql: string, ...params: Array<string | number | null>): Promise<unknown>;
}

export type SavedAccount = {
  userId: string;
  email: string;
  username: string | null;
  lastUsedAt: string;
};

/** How many accounts the sign-in screen offers before it stops being one tap. */
export const MAX_SAVED_ACCOUNTS = 3;

/** The app's local DB, loaded lazily so this module stays importable in tests. */
async function localDb(): Promise<SavedAccountsDb> {
  const { getLocalSqlite } = await import('../../../db/client');
  return getLocalSqlite();
}

/** Most recently used first. */
export async function listSavedAccounts(db?: SavedAccountsDb): Promise<SavedAccount[]> {
  const conn = db ?? (await localDb());
  return conn.getAllAsync<SavedAccount>(
    `SELECT user_id AS userId, email, username, last_used_at AS lastUsedAt
     FROM saved_accounts ORDER BY last_used_at DESC, user_id`,
  );
}

/**
 * Records a successful sign-in. Re-recording the same account moves it to the
 * front instead of duplicating it, and the list is trimmed to the newest
 * MAX_SAVED_ACCOUNTS so the screen stays one tap rather than a directory.
 */
export async function rememberAccount(
  account: { userId: string; email: string; username?: string | null; lastUsedAt: string },
  db?: SavedAccountsDb,
): Promise<void> {
  const conn = db ?? (await localDb());
  await conn.runAsync(
    `INSERT INTO saved_accounts (user_id, email, username, last_used_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET
       email = excluded.email,
       username = excluded.username,
       last_used_at = excluded.last_used_at`,
    account.userId,
    account.email,
    account.username ?? null,
    account.lastUsedAt,
  );
  await conn.runAsync(
    `DELETE FROM saved_accounts WHERE user_id NOT IN (
       SELECT user_id FROM saved_accounts ORDER BY last_used_at DESC, user_id LIMIT ?
     )`,
    MAX_SAVED_ACCOUNTS,
  );
}

/** Local only: forgetting an account removes the prefill, never the account itself. */
export async function forgetAccount(userId: string, db?: SavedAccountsDb): Promise<void> {
  const conn = db ?? (await localDb());
  await conn.runAsync(`DELETE FROM saved_accounts WHERE user_id = ?`, userId);
}

/** What a saved account puts in the identifier field: the username when there is one. */
export function prefillIdentifier(account: SavedAccount): string {
  return account.username?.trim() ? account.username : account.email;
}

/** The label under the one-tap row: the identifier, never a password hint. */
export function accountLabel(account: SavedAccount): string {
  return prefillIdentifier(account);
}
