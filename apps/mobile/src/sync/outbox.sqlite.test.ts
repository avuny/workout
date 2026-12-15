import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
// Real SQLite engine (Node built-in) — triggers, transactions and
// reopen persistence are exercised for real, not faked.
import { DatabaseSync } from 'node:sqlite';
import { afterAll, describe, expect, it } from 'vitest';
import { applyLocalMigrations, type MigrationDb } from '../db/migrations';
import {
  ackOutboxEntries,
  countPendingOutbox,
  listPendingOutbox,
  recordOutboxAttempt,
  SYNC_FOUNDATION_MIGRATION_SQL,
  withRemoteApply,
  type OutboxDb,
} from './outbox';

const dir = mkdtempSync(join(tmpdir(), 'workout-sync-'));
const file = join(dir, 'workout.db');
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const T = '2026-12-15T12:00:00.000Z';

function adapter(db: InstanceType<typeof DatabaseSync>): MigrationDb & OutboxDb {
  return {
    async execAsync(sql: string) { db.exec(sql); },
    async runAsync(sql: string, params: readonly unknown[]) {
      db.prepare(sql).run(...(params as never[]));
    },
    async getAllAsync<T>(sql: string, params: readonly unknown[] = []) {
      return db.prepare(sql).all(...(params as never[])) as T[];
    },
    async getFirstAsync<T>(sql: string, params: readonly unknown[] = []) {
      return (db.prepare(sql).get(...(params as never[])) as T | undefined) ?? null;
    },
  };
}

async function openDb(): Promise<{
  db: InstanceType<typeof DatabaseSync>;
  api: MigrationDb & OutboxDb;
}> {
  const db = new DatabaseSync(file);
  const api = adapter(db);
  await applyLocalMigrations(api);
  // v8 (allocated on #18, comment 7733336048) already applied via
  // applyLocalMigrations; re-applying the same SQL must be a no-op
  // (IF NOT EXISTS / INSERT OR IGNORE throughout).
  db.exec(SYNC_FOUNDATION_MIGRATION_SQL);
  return { db, api };
}

function insertWorkout(db: InstanceType<typeof DatabaseSync>, id: string) {
  db.prepare(
    `INSERT INTO workouts (id, created_at, updated_at, owner_user_id, title,
       status, started_at) VALUES (?, ?, ?, ?, ?, 'finished', ?)`,
  ).run(id, T, T, 'user-1', 'Leg day', T);
}

describe('sync foundation outbox (#16)', () => {
  it('records every local write, tombstones deletes, survives reopen', async () => {
    let { db, api } = await openDb();

    insertWorkout(db, 'w-1');
    db.prepare(
      `INSERT INTO exercises (id, name, equipment, primary_muscle,
         exercise_type, is_custom, owner_user_id, created_at, updated_at)
       VALUES ('ex-custom', 'My lift', 'barbell', 'chest', 'weight-reps',
         1, 'user-1', ?, ?)`,
    ).run(T, T);
    // Catalog row: server-origin, must not be captured.
    db.prepare(
      `INSERT INTO exercises (id, name, equipment, primary_muscle,
         exercise_type, is_custom, owner_user_id, created_at, updated_at)
       VALUES ('ex-catalog', 'Bench', 'barbell', 'chest', 'weight-reps',
         0, NULL, ?, ?)`,
    ).run(T, T);
    // Update + soft delete (tombstone) + hard delete (tombstone).
    db.prepare("UPDATE workouts SET title = 'Leg day v2', updated_at = ? WHERE id = 'w-1'")
      .run('2026-12-15T12:05:00.000Z');
    insertWorkout(db, 'w-2');
    db.prepare("UPDATE workouts SET deleted_at = ?, updated_at = ? WHERE id = 'w-2'")
      .run(T, T);
    insertWorkout(db, 'w-3');
    db.prepare("DELETE FROM workouts WHERE id = 'w-3'").run();

    const pending = await listPendingOutbox(api);
    expect(pending.map((e) => [e.entityType, e.entityId, e.operation])).toEqual([
      ['workouts', 'w-1', 'upsert'],
      ['exercises', 'ex-custom', 'upsert'],
      ['workouts', 'w-1', 'upsert'],
      ['workouts', 'w-2', 'upsert'],
      ['workouts', 'w-2', 'delete'],
      ['workouts', 'w-3', 'upsert'],
      ['workouts', 'w-3', 'delete'],
    ]);
    expect(pending[0]!.ownerUserId).toBe('user-1');
    expect(pending[0]!.payload.title).toBe('Leg day');
    expect(pending[2]!.payload.title).toBe('Leg day v2');
    expect(pending[4]!.payload.deleted_at).toBe(T);
    // Idempotency keys: present, unique, uuid-shaped.
    const keys = pending.map((e) => e.id);
    expect(new Set(keys).size).toBe(keys.length);
    for (const key of keys) {
      expect(key).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    }
    expect(await countPendingOutbox(api)).toBe(7);

    // Restart: close + reopen the same file; entries and keys persist.
    db.close();
    ({ db, api } = await openDb());
    const afterRestart = await listPendingOutbox(api);
    expect(afterRestart.map((e) => e.id)).toEqual(keys);

    // Retry bookkeeping keeps the same key; ack drains pending only.
    await recordOutboxAttempt(api, keys[0]!, 'offline');
    await ackOutboxEntries(api, [keys[0]!, keys[1]!], T);
    const remaining = await listPendingOutbox(api);
    expect(remaining.map((e) => e.id)).toEqual(keys.slice(2));
    const acked = db.prepare(
      'SELECT attempts, last_error, acked_at FROM sync_outbox WHERE id = ?',
    ).get(keys[0]!) as { attempts: number; last_error: string; acked_at: string };
    expect(acked).toEqual({ attempts: 1, last_error: 'offline', acked_at: T });
    db.close();
  });

  it('rolled-back write records nothing; remote apply does not echo', async () => {
    const { db, api } = await openDb();
    const before = await countPendingOutbox(api);

    db.exec('BEGIN;');
    insertWorkout(db, 'w-rollback');
    db.exec('ROLLBACK;');
    expect(await countPendingOutbox(api)).toBe(before);

    await withRemoteApply(api, async () => {
      insertWorkout(db, 'w-remote');
    });
    expect(await countPendingOutbox(api)).toBe(before);
    // Flag reset afterwards: the next local write captures again.
    insertWorkout(db, 'w-local');
    expect(await countPendingOutbox(api)).toBe(before + 1);
    db.close();
  });

  it('captures child rows (sets, template sets) with parent linkage', async () => {
    const { db, api } = await openDb();
    insertWorkout(db, 'w-parent');
    db.prepare(
      `INSERT INTO exercises (id, name, equipment, primary_muscle,
         exercise_type, is_custom, created_at, updated_at)
       VALUES ('ex-1', 'Squat', 'barbell', 'quadriceps', 'weight-reps',
         0, ?, ?)`,
    ).run(T, T);
    db.prepare(
      `INSERT INTO workout_exercises (id, created_at, updated_at,
         workout_id, exercise_id, position) VALUES ('we-1', ?, ?, 'w-parent', 'ex-1', 0)`,
    ).run(T, T);
    db.prepare(
      `INSERT INTO workout_sets (id, created_at, updated_at,
         workout_exercise_id, position, weight_kg, reps)
       VALUES ('ws-1', ?, ?, 'we-1', 0, 60, 8)`,
    ).run(T, T);

    const pending = await listPendingOutbox(api);
    const child = pending.filter((e) => e.entityId === 'ws-1');
    expect(child).toHaveLength(1);
    expect(child[0]!.entityType).toBe('workout_sets');
    expect(child[0]!.payload.workout_exercise_id).toBe('we-1');
    expect(child[0]!.payload.weight_kg).toBe(60);
    db.close();
  });

  it('excludes shipped example templates and their children', async () => {
    const { db, api } = await openDb();
    const before = await countPendingOutbox(api);
    const insertTemplate = (id: string, isExample: number) =>
      db.prepare(
        `INSERT INTO workout_templates (id, owner_user_id, is_example,
           title, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      ).run(id, isExample ? null : 'user-1', isExample, id, T, T);
    const insertTemplateChild = (templateId: string) => {
      db.prepare(
        `INSERT INTO workout_template_exercises (id, template_id,
           exercise_id, position, rest_seconds, created_at, updated_at)
         VALUES (?, ?, 'ex-1', 0, 60, ?, ?)`,
      ).run(`te-${templateId}`, templateId, T, T);
      db.prepare(
        `INSERT INTO workout_template_sets (id, template_exercise_id,
           position, reps, created_at, updated_at)
         VALUES (?, ?, 0, 10, ?, ?)`,
      ).run(`ts-${templateId}`, `te-${templateId}`, T, T);
    };

    insertTemplate('tpl-example', 1);
    insertTemplateChild('tpl-example');
    insertTemplate('tpl-mine', 0);
    insertTemplateChild('tpl-mine');

    const pending = await listPendingOutbox(api);
    const captured = pending.slice(before).map((e) => e.entityId);
    expect(captured).toEqual(['tpl-mine', 'te-tpl-mine', 'ts-tpl-mine']);
    db.close();
  });
});
