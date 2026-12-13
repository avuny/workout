import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
// Real SQLite engine (Node built-in) — not a fake recording SQL strings (B4).
import { DatabaseSync } from 'node:sqlite';
import { afterAll, describe, expect, it } from 'vitest';
import { guardRoute, type LocalSession } from '../features/auth/api/sign-in';
import { applyLocalMigrations, LOCAL_MIGRATIONS, type MigrationDb } from './migrations';

const dir = mkdtempSync(join(tmpdir(), 'workout-sqlite-'));
const file = join(dir, 'workout.db');
afterAll(() => rmSync(dir, { recursive: true, force: true }));

function adapter(db: InstanceType<typeof DatabaseSync>): MigrationDb {
  return {
    async execAsync(sql: string) { db.exec(sql); },
    async getFirstAsync<T>(sql: string) {
      return (db.prepare(sql).get() as T | undefined) ?? null;
    },
  };
}

describe('real SQLite local DB persistence (B4)', () => {
  it('persists user/session, survives close/reopen, upgrade preserves rows', async () => {
    // v1 schema only, as an older app version would have created it.
    let db = new DatabaseSync(file);
    db.exec('CREATE TABLE _migrations (version INTEGER PRIMARY KEY NOT NULL);');
    db.exec(LOCAL_MIGRATIONS[0]!.sql);
    db.exec('INSERT INTO _migrations (version) VALUES (1);');
    db.prepare('INSERT INTO users (id, email, email_verified, created_at, updated_at) VALUES (?, ?, ?, ?, ?)')
      .run('user-1', 'a@b.co', 0, '2026-12-11T00:00:00.000Z', '2026-12-11T00:00:00.000Z');
    db.prepare('INSERT INTO sessions (id, user_id, expires_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?)')
      .run('sess-1', 'user-1', '2020-01-01T00:00:00.000Z', '2026-12-11T00:00:00.000Z', '2026-12-11T00:00:00.000Z');
    db.close();

    // Relaunch + upgrade: reopen the same file, apply pending migrations.
    db = new DatabaseSync(file);
    expect(await applyLocalMigrations(adapter(db))).toBe(6);
    const user = db.prepare('SELECT id, email, username FROM users WHERE id = ?').get('user-1') as
      { id: string; email: string; username: string | null };
    expect(user).toEqual({ id: 'user-1', email: 'a@b.co', username: null });
    const sessionRow = db.prepare(
      `SELECT s.user_id AS userId, u.email, u.email_verified AS emailVerified, s.expires_at AS expiresAt
       FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.deleted_at IS NULL`,
    ).get() as { userId: string; email: string; emailVerified: number; expiresAt: string };
    expect(sessionRow.userId).toBe('user-1');

    // Offline relaunch guard: expired credential still opens local data (B1).
    const local: LocalSession = {
      userId: sessionRow.userId, email: sessionRow.email,
      emailVerified: sessionRow.emailVerified === 1, expiresAt: sessionRow.expiresAt,
    };
    expect(guardRoute(local)).toBe('/(tabs)/workout');

    // Username write/read-back after upgrade, then close/reopen once more.
    db.prepare('UPDATE users SET username = ? WHERE id = ?').run('user_1', 'user-1');
    db.close();
    db = new DatabaseSync(file);
    expect(await applyLocalMigrations(adapter(db))).toBe(6);
    const again = db.prepare('SELECT username FROM users WHERE id = ?').get('user-1') as { username: string };
    expect(again.username).toBe('user_1');
    // v6 (Slice 6 workout templates, C-for-wiring grant #18) applied
    // on upgrade alongside the preserved user/session rows.
    const tables = (db.prepare(
      "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name",
    ).all() as { name: string }[]).map((row) => row.name);
    expect(tables).toEqual(expect.arrayContaining([
      'sessions', 'users', 'workout_template_exercises',
      'workout_template_sets', 'workout_templates',
    ]));
    db.close();
  });
});
