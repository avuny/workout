import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
// Real SQLite engine (Node built-in), same pattern as db migrations test.
import { DatabaseSync } from 'node:sqlite';
import { afterAll, describe, expect, it } from 'vitest';
import { LOCAL_MIGRATIONS } from '../../../db/migrations';
import type { WorkoutTemplateDraft } from '../types';
import { draftToWorkoutTemplate, workoutTemplateToDraft } from './template';
import {
  createSqliteWorkoutTemplateRepository,
  WORKOUT_TEMPLATES_MIGRATION_V6_SQL,
  type WorkoutTemplateDb,
} from './sqlite-repository';

const SQUAT = '11111111-1111-4111-8111-111111111111';
const PLANK = '22222222-2222-4222-8222-222222222222';
const NOW = '2026-12-12T09:00:00.000Z';
const LATER = '2026-12-12T11:00:00.000Z';

const dir = mkdtempSync(join(tmpdir(), 'workout-templates-'));
const file = join(dir, 'workout.db');
afterAll(() => rmSync(dir, { recursive: true, force: true }));

function adapter(db: InstanceType<typeof DatabaseSync>): WorkoutTemplateDb {
  return {
    async execAsync(sql) {
      db.exec(sql);
    },
    async runAsync(sql, params) {
      return db.prepare(sql).run(...(params as never[]));
    },
    async getAllAsync<T>(sql: string, params: readonly unknown[]) {
      return db.prepare(sql).all(...(params as never[])) as T[];
    },
    async getFirstAsync<T>(sql: string, params: readonly unknown[]) {
      return (db.prepare(sql).get(...(params as never[])) as T) ?? null;
    },
    async withTransactionAsync(task) {
      db.exec('BEGIN');
      try {
        await task(adapter(db));
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
  };
}

function openDb() {
  const db = new DatabaseSync(file);
  db.exec('PRAGMA foreign_keys = ON;');
  // v4 (agent-019) creates exercises ahead of v6; stub its key shape.
  db.exec(
    'CREATE TABLE IF NOT EXISTS exercises (id TEXT PRIMARY KEY NOT NULL);',
  );
  for (const id of [SQUAT, PLANK]) {
    db.prepare('INSERT OR IGNORE INTO exercises (id) VALUES (?)').run(id);
  }
  db.exec(WORKOUT_TEMPLATES_MIGRATION_V6_SQL);
  return db;
}

function draft(): WorkoutTemplateDraft {
  return {
    title: 'Leg day',
    notes: 'Heavy',
    exercises: [
      {
        exerciseId: SQUAT,
        restSeconds: 180,
        notes: null,
        sets: [
          {
            weightKg: 100,
            reps: 5,
            durationSeconds: null,
            distanceMeters: null,
          },
        ],
      },
      {
        exerciseId: PLANK,
        restSeconds: 60,
        notes: 'Brace',
        sets: [
          {
            weightKg: null,
            reps: null,
            durationSeconds: 60,
            distanceMeters: null,
          },
        ],
      },
    ],
  };
}

function context(ownerUserId: string | null, now = NOW) {
  let next = Math.floor(Math.random() * 1e9);
  return {
    newId: () => `00000000-0000-4000-8000-${String(++next).padStart(12, '0')}`,
    now,
    ownerUserId,
  };
}

describe('migration v6 SQLite template repository', () => {
  it('appends the staged v6 SQL unchanged to LOCAL_MIGRATIONS (C grant)', () => {
    // C-for-wiring grant, #18 comment 7670264506: the shared
    // migrations file carries the staged SQL byte-for-byte, so the
    // two copies can never drift.
    const v6 = LOCAL_MIGRATIONS.find((m) => m.version === 6);
    expect(v6?.sql).toBe(WORKOUT_TEMPLATES_MIGRATION_V6_SQL);
  });

  it('persists across close/reopen, scopes by owner, tombstones diffs', async () => {
    let db = openDb();
    let repo = createSqliteWorkoutTemplateRepository(adapter(db));
    const mine = draftToWorkoutTemplate(draft(), context('u1'));
    const guest = draftToWorkoutTemplate(
      { ...draft(), title: 'Guest template' },
      context(null),
    );
    await repo.save(mine);
    await repo.save(guest);
    expect(await repo.count('u1')).toBe(1);
    expect(await repo.count(null)).toBe(1);
    expect(await repo.get('u2', mine.id)).toBeNull();
    await expect(repo.save({ ...mine, ownerUserId: 'u2' })).rejects.toThrow(
      'owner',
    );

    // Edit: drop plank; its rows tombstone instead of vanishing.
    const edited = workoutTemplateToDraft(mine);
    edited.exercises = edited.exercises.slice(0, 1);
    await repo.save(draftToWorkoutTemplate(edited, context('u1', LATER), mine));
    const plankRow = db
      .prepare(
        'SELECT deleted_at FROM workout_template_exercises WHERE exercise_id = ?',
      )
      .get(PLANK) as { deleted_at: string | null };
    expect(plankRow.deleted_at).toBe(LATER);
    db.close();

    // Relaunch: reopen the same file, data and tombstones survive.
    db = openDb();
    repo = createSqliteWorkoutTemplateRepository(adapter(db));
    const reopened = await repo.get('u1', mine.id);
    expect(reopened?.title).toBe('Leg day');
    expect(
      reopened?.exercises.filter((e) => e.deletedAt === null),
    ).toHaveLength(1);
    expect(
      workoutTemplateToDraft(reopened!).exercises[0]?.sets[0]?.weightKg,
    ).toBe(100);

    // Remove tombstones the aggregate; other owners unaffected.
    await repo.remove('u2', mine.id, LATER);
    expect(await repo.count('u1')).toBe(1);
    await repo.remove('u1', mine.id, '2026-12-12T11:30:00.000Z');
    expect(await repo.count('u1')).toBe(0);
    expect(await repo.get('u1', mine.id)).toBeNull();
    expect(await repo.count(null)).toBe(1);
    const tombstone = db
      .prepare('SELECT deleted_at FROM workout_templates WHERE id = ?')
      .get(mine.id) as { deleted_at: string | null };
    expect(tombstone.deleted_at).toBe('2026-12-12T11:30:00.000Z');
    // Remove is idempotent: a repeat (stale double-tap/retry) must not
    // re-stamp the tombstone, or per-record sync sees a newer deletion
    // than the one that actually happened.
    await repo.remove('u1', mine.id, '2026-12-12T12:00:00.000Z');
    const restamped = db
      .prepare(
        'SELECT deleted_at, updated_at FROM workout_templates WHERE id = ?',
      )
      .get(mine.id) as { deleted_at: string | null; updated_at: string };
    expect(restamped.deleted_at).toBe('2026-12-12T11:30:00.000Z');
    expect(restamped.updated_at).toBe('2026-12-12T11:30:00.000Z');
    // Children tombstoned earlier (plank dropped at LATER) keep both
    // timestamps on the template remove: re-stamping updated_at would
    // make per-record sync see a newer child deletion than happened
    // (agent-020 minor note on PR #22 at `6931e00`).
    const plankAfter = db
      .prepare(
        'SELECT deleted_at, updated_at FROM workout_template_exercises WHERE exercise_id = ?',
      )
      .get(PLANK) as { deleted_at: string | null; updated_at: string };
    expect(plankAfter.deleted_at).toBe(LATER);
    expect(plankAfter.updated_at).toBe(LATER);
    db.close();
  });

  it('rejects child ids belonging to another template', async () => {
    const db = openDb();
    const repo = createSqliteWorkoutTemplateRepository(adapter(db));
    const mine = draftToWorkoutTemplate(draft(), context('u1'));
    const other = draftToWorkoutTemplate(
      { ...draft(), title: 'Other' },
      context('u1'),
    );
    await repo.save(mine);
    await repo.save(other);
    const stolenExercise = structuredClone(other);
    stolenExercise.exercises[0]!.id = mine.exercises[0]!.id;
    await expect(repo.save(stolenExercise)).rejects.toThrow('another template');
    const stolenSet = structuredClone(other);
    stolenSet.exercises[0]!.sets[0]!.id = mine.exercises[0]!.sets[0]!.id;
    await expect(repo.save(stolenSet)).rejects.toThrow('another exercise');
    // The victim rows are untouched.
    const victim = await repo.get('u1', mine.id);
    expect(victim?.exercises[0]?.sets[0]?.weightKg).toBe(100);
    db.close();
  });

  it('rejects duplicate child ids and tombstone resurrection', async () => {
    const db = openDb();
    const repo = createSqliteWorkoutTemplateRepository(adapter(db));
    const mine = draftToWorkoutTemplate(draft(), context('u1'));
    const dupExercise = structuredClone(mine);
    dupExercise.exercises[1]!.id = dupExercise.exercises[0]!.id;
    await expect(repo.save(dupExercise)).rejects.toThrow('Duplicate');
    const dupSet = structuredClone(mine);
    dupSet.exercises[1]!.sets[0]!.id = dupSet.exercises[0]!.sets[0]!.id;
    await expect(repo.save(dupSet)).rejects.toThrow('Duplicate');

    await repo.save(mine);
    await repo.remove('u1', mine.id, LATER);
    await expect(repo.save({ ...mine, updatedAt: LATER })).rejects.toThrow(
      'deleted template',
    );
    expect(await repo.get('u1', mine.id)).toBeNull();

    // A dropped (tombstoned) child cannot come back live either.
    const other = draftToWorkoutTemplate(
      { ...draft(), title: 'Other' },
      context('u1'),
    );
    await repo.save(other);
    const trimmed = workoutTemplateToDraft(other);
    trimmed.exercises = trimmed.exercises.slice(0, 1);
    await repo.save(
      draftToWorkoutTemplate(trimmed, context('u1', LATER), other),
    );
    await expect(repo.save({ ...other, updatedAt: LATER })).rejects.toThrow(
      'deleted template exercise',
    );
    db.close();
  });

  it('rejects non-finite target values at the repository boundary', async () => {
    const db = openDb();
    const repo = createSqliteWorkoutTemplateRepository(adapter(db));
    const template = draftToWorkoutTemplate(draft(), context('u1'));
    template.exercises[0]!.sets[0]!.weightKg = Number.POSITIVE_INFINITY;
    await expect(repo.save(template)).rejects.toThrow('finite');
    db.close();
  });
  it('rejects a live set under a tombstoned exercise', async () => {
    const db = openDb();
    const repo = createSqliteWorkoutTemplateRepository(adapter(db));
    const template = draftToWorkoutTemplate(draft(), context('u1'));
    const bad = structuredClone(template);
    bad.exercises[0]!.deletedAt = LATER;
    await expect(repo.save(bad)).rejects.toThrow(
      'cannot hold a live template set',
    );
    const badWorkoutTemplate = structuredClone(template);
    badWorkoutTemplate.deletedAt = LATER;
    await expect(repo.save(badWorkoutTemplate)).rejects.toThrow(
      'cannot hold a live template exercise',
    );
    db.close();
  });
  it('example templates list for any owner, uncounted and read-only', async () => {
    const db = openDb();
    const repo = createSqliteWorkoutTemplateRepository(adapter(db));
    const countBefore = await repo.count('u1');
    const example = draftToWorkoutTemplate(draft(), context(null));
    db.prepare(
      'INSERT INTO workout_templates (id, owner_user_id, is_example, title, notes, created_at, updated_at, deleted_at) VALUES (?, NULL, 1, ?, ?, ?, ?, NULL)',
    ).run(example.id, example.title, example.notes, NOW, NOW);
    const listed = await repo.list('u1');
    expect(listed.some((row) => row.id === example.id && row.isExample)).toBe(
      true,
    );
    expect((await repo.get('u1', example.id))?.isExample).toBe(true);
    expect(await repo.count('u1')).toBe(countBefore);
    await expect(repo.save({ ...example, isExample: true })).rejects.toThrow(
      'read-only',
    );
    await expect(repo.save(example)).rejects.toThrow('read-only');
    await repo.remove(null, example.id, LATER);
    expect(await repo.get('u1', example.id)).not.toBeNull();
    db.close();
  });
});
