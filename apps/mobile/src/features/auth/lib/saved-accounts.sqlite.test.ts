import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
// Real SQLite engine (Node built-in), same pattern as the other local-DB tests.
import { DatabaseSync } from 'node:sqlite';
import { afterAll, describe, expect, it } from 'vitest';
import { LOCAL_MIGRATIONS } from '../../../db/migrations';
import {
  MAX_SAVED_ACCOUNTS,
  accountLabel,
  forgetAccount,
  listSavedAccounts,
  prefillIdentifier,
  rememberAccount,
  type SavedAccountsDb,
} from './saved-accounts';

const dir = mkdtempSync(join(tmpdir(), 'workout-saved-accounts-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

let seq = 0;
function freshDb(): InstanceType<typeof DatabaseSync> {
  const db = new DatabaseSync(join(dir, `saved-${seq++}.db`));
  db.exec(LOCAL_MIGRATIONS.find((m) => m.version === 7)!.sql);
  return db;
}

function adapter(db: InstanceType<typeof DatabaseSync>): SavedAccountsDb {
  return {
    async getAllAsync<T>(sql: string, ...params: Array<string | number | null>) {
      return db.prepare(sql).all(...params) as T[];
    },
    async runAsync(sql: string, ...params: Array<string | number | null>) {
      db.prepare(sql).run(...params);
    },
  };
}

const A = { userId: 'user-a', email: 'a@example.test', username: 'alice', lastUsedAt: '2026-12-14T09:00:00.000Z' };
const B = { userId: 'user-b', email: 'b@example.test', username: null, lastUsedAt: '2026-12-14T10:00:00.000Z' };

describe('saved accounts (#26)', () => {
  it('remembers an account by identity only and lists the most recent first', async () => {
    const db = freshDb();
    const conn = adapter(db);
    await rememberAccount(A, conn);
    await rememberAccount(B, conn);

    expect(await listSavedAccounts(conn)).toEqual([
      { userId: 'user-b', email: 'b@example.test', username: null, lastUsedAt: '2026-12-14T10:00:00.000Z' },
      { userId: 'user-a', email: 'a@example.test', username: 'alice', lastUsedAt: '2026-12-14T09:00:00.000Z' },
    ]);
    // Nothing credential-like is stored: the table has these four columns.
    const columns = (db.prepare(`PRAGMA table_info(saved_accounts)`).all() as Array<{ name: string }>).map((c) => c.name);
    expect(columns).toEqual(['user_id', 'email', 'username', 'last_used_at']);
  });

  it('re-signing in moves an account to the front instead of duplicating it', async () => {
    const db = freshDb();
    const conn = adapter(db);
    await rememberAccount(A, conn);
    await rememberAccount(B, conn);
    await rememberAccount({ ...A, lastUsedAt: '2026-12-14T11:00:00.000Z', username: 'alice2' }, conn);

    const rows = await listSavedAccounts(conn);
    expect(rows.map((row) => row.userId)).toEqual(['user-a', 'user-b']);
    expect(rows[0]).toEqual({ userId: 'user-a', email: 'a@example.test', username: 'alice2', lastUsedAt: '2026-12-14T11:00:00.000Z' });
  });

  it(`keeps at most ${MAX_SAVED_ACCOUNTS} accounts, dropping the least recently used`, async () => {
    const db = freshDb();
    const conn = adapter(db);
    for (let index = 0; index < MAX_SAVED_ACCOUNTS + 2; index += 1) {
      await rememberAccount({
        userId: `user-${index}`,
        email: `u${index}@example.test`,
        username: null,
        lastUsedAt: `2026-12-14T0${index}:00:00.000Z`,
      }, conn);
    }
    const rows = await listSavedAccounts(conn);
    expect(rows).toHaveLength(MAX_SAVED_ACCOUNTS);
    expect(rows.map((row) => row.userId)).toEqual(['user-4', 'user-3', 'user-2']);
  });

  it('forgets one account locally and leaves the rest alone', async () => {
    const db = freshDb();
    const conn = adapter(db);
    await rememberAccount(A, conn);
    await rememberAccount(B, conn);
    await forgetAccount('user-a', conn);
    expect((await listSavedAccounts(conn)).map((row) => row.userId)).toEqual(['user-b']);
  });

  it('prefills the username when there is one, otherwise the email', async () => {
    expect(prefillIdentifier({ ...A, username: 'alice' })).toBe('alice');
    expect(prefillIdentifier({ ...B, username: null })).toBe('b@example.test');
    expect(prefillIdentifier({ ...B, username: '   ' })).toBe('b@example.test');
    expect(accountLabel({ ...A, username: 'alice' })).toBe('alice');
  });
});
