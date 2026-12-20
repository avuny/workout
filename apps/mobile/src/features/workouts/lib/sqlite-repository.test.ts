import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it, vi } from 'vitest';
import type { Exercise } from '../types';
import { historyEntries } from './workout-logic';
import { elapsedSeconds } from './timing';
import {
  createSqliteWorkoutRepository,
  WORKOUTS_MIGRATION_V5_SQL,
  WORKOUTS_MIGRATION_VERSION,
  type WorkoutsSqliteDb,
} from './sqlite-repository';

// Real SQLite engine (Node built-in), same approach as
// src/db/migrations.sqlite.test.ts — not a fake recording SQL strings.
function adapter(db: InstanceType<typeof DatabaseSync>): WorkoutsSqliteDb {
  return {
    async execAsync(sql) {
      db.exec(sql);
    },
    async runAsync(sql, params) {
      return db.prepare(sql).run(...(params as never[]));
    },
    async getAllAsync<T>(sql: string, params: readonly unknown[] = []) {
      return db.prepare(sql).all(...(params as never[])) as T[];
    },
    async getFirstAsync<T>(sql: string, params: readonly unknown[] = []) {
      return (
        (db.prepare(sql).get(...(params as never[])) as T | undefined) ?? null
      );
    },
    async withTransactionAsync(task) {
      db.exec('BEGIN;');
      try {
        await task(adapter(db));
        db.exec('COMMIT;');
      } catch (error) {
        db.exec('ROLLBACK;');
        throw error;
      }
    },
  };
}

const NOW = '2026-12-12T07:00:00.000Z';
const ownerA = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const ownerB = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

const bench: Exercise = {
  id: '11111111-1111-4111-8111-111111111111',
  createdAt: NOW,
  updatedAt: NOW,
  deletedAt: null,
  name: 'Bench Press',
  equipment: 'barbell',
  primaryMuscle: 'chest',
  secondaryMuscles: ['triceps'],
  exerciseType: 'weight-reps',
  assetUrl: null,
  isCustom: false,
  ownerUserId: null,
};

const plank: Exercise = {
  ...bench,
  id: '22222222-2222-4222-8222-222222222222',
  name: 'Plank',
  equipment: 'none',
  primaryMuscle: 'abdominals',
  secondaryMuscles: [],
  exerciseType: 'duration',
};

const customB: Exercise = {
  ...bench,
  id: '66666666-6666-4666-8666-666666666666',
  name: 'B Custom Row',
  isCustom: true,
  ownerUserId: ownerB,
};

/**
 * Agent-019's allocated v4 `exercises` table (columns this store
 * joins), so foreign keys resolve in the same order the real
 * migration sequence applies them: v4 before v5.
 */
function seedExercises(
  db: InstanceType<typeof DatabaseSync>,
  exercises: Exercise[],
) {
  db.exec(
    `CREATE TABLE IF NOT EXISTS exercises (
       id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL,
       equipment TEXT NOT NULL, primary_muscle TEXT NOT NULL,
       secondary_muscles TEXT NOT NULL DEFAULT '[]',
       exercise_type TEXT NOT NULL, asset_url TEXT,
       is_custom INTEGER NOT NULL DEFAULT 0, owner_user_id TEXT,
       created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
       deleted_at TEXT, catalog_version INTEGER NOT NULL DEFAULT 0
     );`,
  );
  const insert = db.prepare(
    `INSERT INTO exercises VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0);`,
  );
  for (const exercise of exercises)
    insert.run(
      exercise.id,
      exercise.name,
      exercise.equipment,
      exercise.primaryMuscle,
      JSON.stringify(exercise.secondaryMuscles),
      exercise.exerciseType,
      exercise.assetUrl,
      exercise.isCustom ? 1 : 0,
      exercise.ownerUserId,
      exercise.createdAt,
      exercise.updatedAt,
      exercise.deletedAt,
    );
}

/**
 * The queue that serialises statements lives on the connection now (#292), in
 * `db/sqlite.ts`, because ten modules share it and the store was only one of
 * them. These cases used to test the store's own queue; they test the same
 * invariant where it now lives, by putting the connection queue in front of the
 * adapter exactly as `getLocalSqlite` does.
 */
function queued<T>(handle: T): T {
  let tail: Promise<unknown> = Promise.resolve();
  const run = <R>(task: () => Promise<R>): Promise<R> => {
    const result = tail.then(task, task);
    tail = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  };
  const source = handle as unknown as Record<string, unknown>;
  const wrapped = { ...source };
  for (const method of [
    'execAsync',
    'runAsync',
    'getAllAsync',
    'getFirstAsync',
  ]) {
    const original = source[method] as unknown as (
      ...args: unknown[]
    ) => Promise<unknown>;
    wrapped[method] = (...args: unknown[]) => run(() => original(...args));
  }
  const transaction = source.withTransactionAsync as unknown as (
    task: (tx: unknown) => Promise<void>,
  ) => Promise<void>;
  wrapped.withTransactionAsync = (task: (tx: unknown) => Promise<void>) =>
    run(() => transaction((tx) => task(tx)));
  return wrapped as T;
}

function harness(db: InstanceType<typeof DatabaseSync>, idOffset = 0) {
  let tick = 0;
  let id = idOffset;
  const base = Date.parse(NOW);
  return createSqliteWorkoutRepository(queued(adapter(db)), {
    now: () => new Date(base + tick++ * 60_000),
    newId: () => `33333333-3333-4333-8333-${String(++id).padStart(12, '0')}`,
  });
}

describe('workouts SQLite store (migration v5, allocated on #18)', () => {
  it('allocates version 5 and preserves existing rows on upgrade', async () => {
    expect(WORKOUTS_MIGRATION_VERSION).toBe(5);
    expect(WORKOUTS_MIGRATION_V5_SQL).toContain('source_template_id');
    const db = new DatabaseSync(':memory:');
    db.exec(
      `CREATE TABLE users (
         id TEXT PRIMARY KEY NOT NULL, email TEXT NOT NULL,
         created_at TEXT NOT NULL, updated_at TEXT NOT NULL
       );
       INSERT INTO users VALUES ('user-1', 'a@b.co', '${NOW}', '${NOW}');`,
    );
    seedExercises(db, [bench]);
    const repo = harness(db);
    await repo.ensureSchema();
    await repo.ensureSchema();
    const user = db
      .prepare('SELECT email FROM users WHERE id = ?')
      .get('user-1') as { email: string };
    expect(user.email).toBe('a@b.co');
    db.close();
  });

  it('restores an active workout after DB close/reopen with correct elapsed and rest', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'workout-sqlite-'));
    const file = join(dir, 'workout.db');
    try {
      let db = new DatabaseSync(file);
      db.exec('PRAGMA foreign_keys = ON;');
      seedExercises(db, [bench, plank]);
      let repo = harness(db);
      await repo.ensureSchema();

      const started = await repo.startWorkout(null);
      await expect(repo.startWorkout(null)).rejects.toMatchObject({
        code: 'active-workout-exists',
      });
      await repo.addExercise(started.workout.id, bench.id);
      let detail = await repo.addExercise(started.workout.id, plank.id);
      const [benchEntry, plankEntry] = detail.exercises;
      await repo.addSet(started.workout.id, benchEntry.workoutExercise.id, {
        weightKg: 60,
        reps: 8,
      });
      detail = await repo.addSet(
        started.workout.id,
        plankEntry.workoutExercise.id,
        { durationSeconds: 45 },
      );
      const benchSet = detail.exercises[0].sets[0];
      detail = await repo.completeSet(started.workout.id, benchSet.id);
      expect(detail.workout.restDurationSeconds).toBe(120);
      expect(detail.workout.restEndsAt).not.toBeNull();
      await repo.setWeightUnit('lb');
      // Simulated kill: close the file; nothing is kept in memory.
      db.close();

      db = new DatabaseSync(file);
      db.exec('PRAGMA foreign_keys = ON;');
      repo = harness(db, 100);
      await repo.ensureSchema();
      const restored = await repo.getActiveWorkout(null);
      expect(restored?.workout.id).toBe(started.workout.id);
      expect(restored?.exercises).toHaveLength(2);
      expect(restored?.exercises[0].sets[0].completedAt).not.toBeNull();
      expect(restored?.workout.restEndsAt).toBe(detail.workout.restEndsAt);
      // Elapsed derives from persisted started_at alone: started at
      // 07:00, so 09:00 is two hours regardless of the relaunch gap.
      expect(
        elapsedSeconds(restored!.workout, new Date('2026-12-12T09:00:00.000Z')),
      ).toBe(7200);
      expect(await repo.getWeightUnit()).toBe('lb');

      const finished = await repo.finishWorkout(started.workout.id, 'Push day');
      expect(finished.workout.status).toBe('finished');
      expect(await repo.getActiveWorkout(null)).toBeNull();
      const entries = historyEntries(
        await repo.listHistory(null),
        new Date('2026-12-12T09:00:00.000Z'),
        (date) => `Workout ${date}`,
      );
      expect(entries).toHaveLength(1);
      expect(entries[0].title).toBe('Push day');
      expect(entries[0].summary.volumeKg).toBe(480);

      const next = await repo.startWorkout(null);
      expect(await repo.previousHints(null, bench.id, next.workout.id)).toEqual(
        [
          {
            weightKg: 60,
            reps: 8,
            durationSeconds: null,
            distanceMeters: null,
          },
        ],
      );
      db.close();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('enforces one active workout per owner in the schema itself', async () => {
    const db = new DatabaseSync(':memory:');
    seedExercises(db, [bench]);
    const repo = harness(db);
    await repo.ensureSchema();
    await repo.startWorkout(ownerA);
    // A second owner may train on the same device; the same owner may
    // not, even bypassing the repository check.
    await repo.startWorkout(ownerB);
    expect(() =>
      db
        .prepare(
          `INSERT INTO workouts
             (id, created_at, updated_at, owner_user_id, status, started_at)
           VALUES ('x', ?, ?, ?, 'active', ?);`,
        )
        .run(NOW, NOW, ownerA, NOW),
    ).toThrow(/UNIQUE constraint failed/);
    expect((await repo.getActiveWorkout(ownerA))?.workout.ownerUserId).toBe(
      ownerA,
    );
    db.close();
  });

  it('keeps picker and adds owner-scoped, and validates sets at the boundary', async () => {
    const db = new DatabaseSync(':memory:');
    seedExercises(db, [bench, customB]);
    const repo = harness(db);
    await repo.ensureSchema();
    expect(
      (await repo.listPickerExercises(ownerA)).map((row) => row.id),
    ).toEqual([bench.id]);
    expect(
      (await repo.listPickerExercises(ownerB)).map((row) => row.name),
    ).toEqual(['B Custom Row', 'Bench Press']);

    const started = await repo.startWorkout(ownerA);
    await expect(
      repo.addExercise(started.workout.id, customB.id),
    ).rejects.toMatchObject({ code: 'exercise-not-found' });
    const detail = await repo.addExercise(started.workout.id, bench.id);
    const entryId = detail.exercises[0].workoutExercise.id;
    await expect(
      repo.addSet(started.workout.id, entryId, { distanceMeters: 100 }),
    ).rejects.toMatchObject({ code: 'set-invalid' });
    const withSet = await repo.addSet(started.workout.id, entryId, {
      weightKg: 60,
    });
    await expect(
      repo.completeSet(started.workout.id, withSet.exercises[0].sets[0].id),
    ).rejects.toMatchObject({ code: 'set-incomplete' });
    db.close();
  });

  it('creates a template-started workout atomically or not at all', async () => {
    const db = new DatabaseSync(':memory:');
    seedExercises(db, [bench, plank]);
    const repo = harness(db);
    await repo.ensureSchema();
    await expect(
      repo.startWorkout(null, {
        sourceTemplateId: '44444444-4444-4444-8444-444444444444',
        title: 'Template day',
        notes: 'template notes',
        exercises: [
          {
            exerciseId: bench.id,
            notes: 'entry notes',
            sets: [{ weightKg: 60, reps: 8 }],
          },
          { exerciseId: plank.id, sets: [{ weightKg: 10 }] },
        ],
      }),
    ).rejects.toMatchObject({ code: 'set-invalid' });
    expect(await repo.getActiveWorkout(null)).toBeNull();

    const started = await repo.startWorkout(null, {
      sourceTemplateId: '44444444-4444-4444-8444-444444444444',
      title: 'Template day',
      notes: 'template notes',
      exercises: [
        {
          exerciseId: bench.id,
          notes: 'entry notes',
          sets: [{ weightKg: 60, reps: 8 }],
        },
        { exerciseId: plank.id, sets: [{ durationSeconds: 45 }] },
      ],
    });
    expect(started.workout.sourceTemplateId).toBe(
      '44444444-4444-4444-8444-444444444444',
    );
    expect(started.workout.notes).toBe('template notes');
    expect(started.exercises[0].workoutExercise.notes).toBe('entry notes');
    expect(started.exercises[0].sets[0].completedAt).toBeNull();
    db.close();
  });

  it('tombstones on discard/delete and guards status transitions', async () => {
    const db = new DatabaseSync(':memory:');
    seedExercises(db, [bench]);
    const repo = harness(db);
    await repo.ensureSchema();
    const started = await repo.startWorkout(null);
    await expect(
      repo.deleteHistoryWorkout(started.workout.id),
    ).rejects.toMatchObject({
      code: 'workout-not-finished',
    });
    await repo.discardWorkout(started.workout.id);
    expect(await repo.getWorkout(started.workout.id)).toBeNull();
    const row = db
      .prepare('SELECT deleted_at FROM workouts WHERE id = ?')
      .get(started.workout.id) as { deleted_at: string | null };
    expect(row.deleted_at).not.toBeNull();

    const second = await repo.startWorkout(null);
    await repo.finishWorkout(second.workout.id);
    await expect(repo.discardWorkout(second.workout.id)).rejects.toMatchObject({
      code: 'workout-not-active',
    });
    await repo.deleteHistoryWorkout(second.workout.id);
    expect(await repo.listHistory(null)).toEqual([]);
    db.close();
  });

  it('tombstone hierarchy holds at row level for sync (no live child under a deleted parent)', async () => {
    const db = new DatabaseSync(':memory:');
    seedExercises(db, [bench, plank]);
    const repo = harness(db);
    await repo.ensureSchema();
    const liveChildren = (workoutId: string) =>
      db
        .prepare(
          `SELECT
             (SELECT COUNT(*) FROM workout_exercises
               WHERE workout_id = ? AND deleted_at IS NULL) AS entries,
             (SELECT COUNT(*) FROM workout_sets s
               JOIN workout_exercises e ON e.id = s.workout_exercise_id
               WHERE e.workout_id = ? AND s.deleted_at IS NULL) AS sets`,
        )
        .get(workoutId, workoutId) as { entries: number; sets: number };

    // removeExercise tombstones the entry's sets with it.
    const started = await repo.startWorkout(null);
    await repo.addExercise(started.workout.id, bench.id);
    let detail = await repo.addExercise(started.workout.id, plank.id);
    const [benchEntry, plankEntry] = detail.exercises;
    await repo.addSet(started.workout.id, benchEntry.workoutExercise.id, {
      weightKg: 60,
      reps: 8,
    });
    await repo.addSet(started.workout.id, plankEntry.workoutExercise.id, {
      durationSeconds: 45,
    });
    expect(liveChildren(started.workout.id)).toEqual({ entries: 2, sets: 2 });
    await repo.removeExercise(
      started.workout.id,
      plankEntry.workoutExercise.id,
    );
    expect(liveChildren(started.workout.id)).toEqual({ entries: 1, sets: 1 });

    // Discard tombstones every remaining entry and set, so per-record
    // sync never sees a live child under the deleted workout.
    await repo.discardWorkout(started.workout.id);
    expect(liveChildren(started.workout.id)).toEqual({ entries: 0, sets: 0 });

    // History delete cascades the same way.
    const second = await repo.startWorkout(null);
    detail = await repo.addExercise(second.workout.id, bench.id);
    await repo.addSet(
      second.workout.id,
      detail.exercises[0].workoutExercise.id,
      { weightKg: 60, reps: 8 },
    );
    await repo.finishWorkout(second.workout.id);
    await repo.deleteHistoryWorkout(second.workout.id);
    expect(liveChildren(second.workout.id)).toEqual({ entries: 0, sets: 0 });
    db.close();
  });

  it('refuses operations on tombstoned sets and entries', async () => {
    const db = new DatabaseSync(':memory:');
    seedExercises(db, [bench, plank]);
    const repo = harness(db);
    await repo.ensureSchema();
    const started = await repo.startWorkout(null);
    await repo.addExercise(started.workout.id, bench.id);
    const detail = await repo.addExercise(started.workout.id, plank.id);
    const [benchEntry, plankEntry] = detail.exercises;
    const withSet = await repo.addSet(
      started.workout.id,
      benchEntry.workoutExercise.id,
      { weightKg: 60, reps: 8 },
    );
    const setId = withSet.exercises[0].sets[0].id;
    await repo.removeSet(started.workout.id, setId);
    // A tombstoned set cannot be edited, completed or re-removed:
    // deletes are final, never resurrected by a stale id.
    await expect(
      repo.updateSet(started.workout.id, setId, { reps: 9 }),
    ).rejects.toMatchObject({ code: 'set-not-found' });
    await expect(
      repo.completeSet(started.workout.id, setId),
    ).rejects.toMatchObject({ code: 'set-not-found' });
    await expect(
      repo.removeSet(started.workout.id, setId),
    ).rejects.toMatchObject({ code: 'set-not-found' });

    await repo.removeExercise(
      started.workout.id,
      plankEntry.workoutExercise.id,
    );
    await expect(
      repo.addSet(started.workout.id, plankEntry.workoutExercise.id, {
        durationSeconds: 30,
      }),
    ).rejects.toMatchObject({ code: 'exercise-not-found' });
    await expect(
      repo.moveExercise(started.workout.id, plankEntry.workoutExercise.id, 0),
    ).rejects.toMatchObject({ code: 'exercise-not-found' });
    await expect(
      repo.removeExercise(started.workout.id, plankEntry.workoutExercise.id),
    ).rejects.toMatchObject({ code: 'exercise-not-found' });
    // The live entry is untouched by the refused operations.
    const after = await repo.getWorkout(started.workout.id);
    expect(after?.exercises.map((entry) => entry.exercise.id)).toEqual([
      bench.id,
    ]);
    db.close();
  });

  it('scopes previous hints by owner in SQL, ignoring incomplete newer work', async () => {
    const db = new DatabaseSync(':memory:');
    seedExercises(db, [bench, plank]);
    const repo = harness(db);
    await repo.ensureSchema();
    // Owner A finishes bench 60x8 (the hint source).
    const a = await repo.startWorkout(ownerA);
    let detail = await repo.addExercise(a.workout.id, bench.id);
    detail = await repo.addSet(
      a.workout.id,
      detail.exercises[0].workoutExercise.id,
      {
        weightKg: 60,
        reps: 8,
      },
    );
    await repo.completeSet(a.workout.id, detail.exercises[0].sets[0].id);
    await repo.finishWorkout(a.workout.id);
    // Owner B finishes bench heavier, later: must not leak into A's hints.
    const b = await repo.startWorkout(ownerB);
    detail = await repo.addExercise(b.workout.id, bench.id);
    detail = await repo.addSet(
      b.workout.id,
      detail.exercises[0].workoutExercise.id,
      {
        weightKg: 100,
        reps: 5,
      },
    );
    await repo.completeSet(b.workout.id, detail.exercises[0].sets[0].id);
    await repo.finishWorkout(b.workout.id);
    // A finishes a newer bench workout with no completed set, and a
    // plank workout: neither shadows the completed bench hint.
    const incomplete = await repo.startWorkout(ownerA);
    detail = await repo.addExercise(incomplete.workout.id, bench.id);
    await repo.addSet(
      incomplete.workout.id,
      detail.exercises[0].workoutExercise.id,
      {
        weightKg: 70,
        reps: 6,
      },
    );
    await repo.finishWorkout(incomplete.workout.id);
    const current = await repo.startWorkout(ownerA);
    expect(
      await repo.previousHints(ownerA, bench.id, current.workout.id),
    ).toEqual([
      { weightKg: 60, reps: 8, durationSeconds: null, distanceMeters: null },
    ]);
    expect(
      await repo.previousHints(null, bench.id, current.workout.id),
    ).toEqual([]);
    db.close();
  });
});

describe('tombstoned exercise (spec R3, SQLite store)', () => {
  it('picker excludes it and add refuses, but history keeps the joined name', async () => {
    const db = new DatabaseSync(':memory:');
    seedExercises(db, [bench, plank]);
    db.exec(WORKOUTS_MIGRATION_V5_SQL);
    const repo = harness(db);
    const started = await repo.startWorkout(null);
    let detail = await repo.addExercise(started.workout.id, bench.id);
    detail = await repo.addSet(
      started.workout.id,
      detail.exercises[0].workoutExercise.id,
      { weightKg: 60, reps: 8 },
    );
    await repo.completeSet(started.workout.id, detail.exercises[0].sets[0].id);
    await repo.finishWorkout(started.workout.id);
    db.prepare('UPDATE exercises SET deleted_at = ? WHERE id = ?').run(
      '2026-12-12T09:00:00.000Z',
      bench.id,
    );
    expect((await repo.listPickerExercises(null)).map((e) => e.name)).toEqual([
      'Plank',
    ]);
    const next = await repo.startWorkout(null);
    await expect(
      repo.addExercise(next.workout.id, bench.id),
    ).rejects.toMatchObject({ code: 'exercise-not-found' });
    const history = await repo.listHistory(null);
    expect(history).toHaveLength(1);
    expect(history[0].exercises[0].exercise.name).toBe('Bench Press');
    db.close();
  });
});

describe('rest ownership on removal (SQLite store)', () => {
  it('removing an earlier set keeps the running rest; removing the latest set or its exercise clears it', async () => {
    const db = new DatabaseSync(':memory:');
    seedExercises(db, [bench, plank]);
    db.exec(WORKOUTS_MIGRATION_V5_SQL);
    const repo = harness(db);
    const started = await repo.startWorkout(null);
    let detail = await repo.addExercise(started.workout.id, bench.id);
    const entryId = detail.exercises[0].workoutExercise.id;
    detail = await repo.addSet(started.workout.id, entryId, {
      weightKg: 60,
      reps: 8,
    });
    const firstSet = detail.exercises[0].sets[0].id;
    detail = await repo.addSet(started.workout.id, entryId, {
      weightKg: 60,
      reps: 6,
    });
    const secondSet = detail.exercises[0].sets[1].id;
    await repo.completeSet(started.workout.id, firstSet);
    detail = await repo.completeSet(started.workout.id, secondSet);
    expect(detail.workout.restEndsAt).not.toBeNull();
    detail = await repo.removeSet(started.workout.id, firstSet);
    expect(detail.workout.restEndsAt).not.toBeNull();
    detail = await repo.removeSet(started.workout.id, secondSet);
    expect(detail.workout.restEndsAt).toBeNull();
    expect(detail.workout.restDurationSeconds).toBeNull();
    detail = await repo.addSet(started.workout.id, entryId, {
      weightKg: 60,
      reps: 5,
    });
    detail = await repo.completeSet(
      started.workout.id,
      detail.exercises[0].sets[0].id,
    );
    expect(detail.workout.restEndsAt).not.toBeNull();
    detail = await repo.removeExercise(started.workout.id, entryId);
    expect(detail.workout.restEndsAt).toBeNull();
    expect(detail.workout.restDurationSeconds).toBeNull();
    db.close();
  });
});

describe('rest ownership at equal completion timestamps (SQLite store)', () => {
  it('completions in the same millisecond stay ordered, so clearing the earlier set keeps the later rest', async () => {
    const db = new DatabaseSync(':memory:');
    seedExercises(db, [bench]);
    let id = 0;
    const repo = createSqliteWorkoutRepository(adapter(db), {
      now: () => new Date(NOW),
      newId: () => `33333333-3333-4333-8333-${String(++id).padStart(12, '0')}`,
    });
    await repo.ensureSchema();
    const started = await repo.startWorkout(null);
    let detail = await repo.addExercise(started.workout.id, bench.id);
    const entryId = detail.exercises[0].workoutExercise.id;
    detail = await repo.addSet(started.workout.id, entryId, {
      weightKg: 60,
      reps: 8,
    });
    const firstSet = detail.exercises[0].sets[0].id;
    detail = await repo.addSet(started.workout.id, entryId, {
      weightKg: 60,
      reps: 6,
    });
    const secondSet = detail.exercises[0].sets[1].id;
    await repo.completeSet(started.workout.id, firstSet);
    detail = await repo.completeSet(started.workout.id, secondSet);
    const [first, second] = detail.exercises[0].sets;
    expect(second.completedAt! > first.completedAt!).toBe(true);
    detail = await repo.uncompleteSet(started.workout.id, firstSet);
    expect(detail.workout.restEndsAt).not.toBeNull();
    detail = await repo.uncompleteSet(started.workout.id, secondSet);
    expect(detail.workout.restEndsAt).toBeNull();
    db.close();
  });
});

describe('rest duration validation (SQLite store)', () => {
  it('refuses non-finite, non-integer and non-positive restSeconds on add and template start', async () => {
    const db = new DatabaseSync(':memory:');
    seedExercises(db, [bench]);
    const repo = harness(db);
    await repo.ensureSchema();
    const started = await repo.startWorkout(null);
    for (const restSeconds of [
      Number.NaN,
      Number.POSITIVE_INFINITY,
      0,
      -30,
      90.5,
    ]) {
      await expect(
        repo.addExercise(started.workout.id, bench.id, { restSeconds }),
      ).rejects.toMatchObject({ code: 'rest-invalid' });
    }
    expect((await repo.getWorkout(started.workout.id))?.exercises).toHaveLength(
      0,
    );
    await repo.discardWorkout(started.workout.id);
    await expect(
      repo.startWorkout(null, {
        exercises: [{ exerciseId: bench.id, restSeconds: -30 }],
      }),
    ).rejects.toMatchObject({ code: 'rest-invalid' });
    expect(await repo.getActiveWorkout(null)).toBeNull();
    db.close();
  });
});

describe('move index validation (SQLite store)', () => {
  it('refuses non-finite and non-integer toIndex, order unchanged; out-of-range integers clamp', async () => {
    const db = new DatabaseSync(':memory:');
    seedExercises(db, [bench, plank]);
    const repo = harness(db);
    await repo.ensureSchema();
    const started = await repo.startWorkout(null);
    await repo.addExercise(started.workout.id, bench.id);
    let detail = await repo.addExercise(started.workout.id, plank.id);
    const plankEntryId = detail.exercises[1].workoutExercise.id;
    for (const toIndex of [Number.NaN, Number.POSITIVE_INFINITY, 0.5]) {
      await expect(
        repo.moveExercise(started.workout.id, plankEntryId, toIndex),
      ).rejects.toMatchObject({ code: 'position-invalid' });
    }
    detail = (await repo.getWorkout(started.workout.id))!;
    expect(detail.exercises.map((e) => e.exercise.name)).toEqual([
      'Bench Press',
      'Plank',
    ]);
    detail = await repo.moveExercise(started.workout.id, plankEntryId, 99);
    expect(detail.exercises.map((e) => e.exercise.name)).toEqual([
      'Bench Press',
      'Plank',
    ]);
    db.close();
  });
});

describe('complete/uncomplete idempotency (SQLite store)', () => {
  it('re-completing keeps the original completedAt and running rest; uncompleting an incomplete set is a no-op', async () => {
    const db = new DatabaseSync(':memory:');
    seedExercises(db, [bench]);
    const repo = harness(db);
    await repo.ensureSchema();
    const started = await repo.startWorkout(null);
    let detail = await repo.addExercise(started.workout.id, bench.id);
    const entryId = detail.exercises[0].workoutExercise.id;
    detail = await repo.addSet(started.workout.id, entryId, {
      weightKg: 60,
      reps: 8,
    });
    const setId = detail.exercises[0].sets[0].id;

    const beforeUncomplete = detail;
    detail = await repo.uncompleteSet(started.workout.id, setId);
    expect(detail.exercises[0].sets[0].completedAt).toBeNull();
    expect(detail.exercises[0].sets[0].updatedAt).toBe(
      beforeUncomplete.exercises[0].sets[0].updatedAt,
    );
    expect(detail.workout.updatedAt).toBe(beforeUncomplete.workout.updatedAt);

    detail = await repo.completeSet(started.workout.id, setId);
    const completedAt = detail.exercises[0].sets[0].completedAt;
    const restEndsAt = detail.workout.restEndsAt;
    const workoutUpdatedAt = detail.workout.updatedAt;
    expect(completedAt).not.toBeNull();
    expect(restEndsAt).not.toBeNull();

    detail = await repo.completeSet(started.workout.id, setId);
    expect(detail.exercises[0].sets[0].completedAt).toBe(completedAt);
    expect(detail.workout.restEndsAt).toBe(restEndsAt);
    expect(detail.workout.updatedAt).toBe(workoutUpdatedAt);
    db.close();
  });
});

describe('skip-rest/rename idempotency (SQLite store)', () => {
  it('skipping with no rest running and renaming to the same title are no-ops', async () => {
    const db = new DatabaseSync(':memory:');
    seedExercises(db, [bench]);
    const repo = harness(db);
    await repo.ensureSchema();
    const started = await repo.startWorkout(null, { title: 'Push day' });
    const before = started.workout.updatedAt;

    let detail = await repo.skipRest(started.workout.id);
    expect(detail.workout.restEndsAt).toBeNull();
    expect(detail.workout.updatedAt).toBe(before);

    detail = await repo.renameWorkout(started.workout.id, 'Push day');
    expect(detail.workout.title).toBe('Push day');
    expect(detail.workout.updatedAt).toBe(before);

    detail = await repo.renameWorkout(started.workout.id, 'Pull day');
    expect(detail.workout.title).toBe('Pull day');
    expect(detail.workout.updatedAt).not.toBe(before);
    db.close();
  });
});

describe('earlier child tombstones keep their timestamps (SQLite store)', () => {
  it('discard does not re-stamp children removed earlier, and rename after discard refuses', async () => {
    const db = new DatabaseSync(':memory:');
    seedExercises(db, [bench, plank]);
    const repo = harness(db);
    await repo.ensureSchema();
    const started = await repo.startWorkout(null);
    await repo.addExercise(started.workout.id, bench.id);
    const detail = await repo.addExercise(started.workout.id, plank.id);
    const [benchEntry, plankEntry] = detail.exercises;
    await repo.addSet(started.workout.id, benchEntry.workoutExercise.id, {
      weightKg: 60,
      reps: 8,
    });
    await repo.addSet(started.workout.id, plankEntry.workoutExercise.id, {
      durationSeconds: 45,
    });

    await repo.removeExercise(
      started.workout.id,
      plankEntry.workoutExercise.id,
    );
    const childRows = () =>
      db
        .prepare(
          `SELECT e.deleted_at AS entry_deleted, e.updated_at AS entry_updated,
                  s.deleted_at AS set_deleted, s.updated_at AS set_updated
           FROM workout_exercises e
           JOIN workout_sets s ON s.workout_exercise_id = e.id
           WHERE e.id = ?`,
        )
        .get(plankEntry.workoutExercise.id) as {
        entry_deleted: string;
        entry_updated: string;
        set_deleted: string;
        set_updated: string;
      };
    const removed = childRows();
    expect(removed.entry_deleted).not.toBeNull();

    await repo.discardWorkout(started.workout.id);
    // Both timestamps preserved: re-stamping updated_at would make
    // per-record sync see a newer child deletion than happened.
    expect(childRows()).toEqual(removed);
    const benchRow = db
      .prepare('SELECT deleted_at FROM workout_exercises WHERE id = ?')
      .get(benchEntry.workoutExercise.id) as { deleted_at: string | null };
    expect(benchRow.deleted_at).not.toBeNull();
    expect(benchRow.deleted_at).not.toBe(removed.entry_deleted);

    await expect(
      repo.renameWorkout(started.workout.id, 'Ghost'),
    ).rejects.toMatchObject({ code: 'workout-not-found' });
    db.close();
  });
});

describe('same-value update / same-position move are no-ops (SQLite store)', () => {
  it('does not churn updated_at when nothing changes', async () => {
    const db = new DatabaseSync(':memory:');
    seedExercises(db, [bench, plank]);
    const repo = harness(db);
    await repo.ensureSchema();
    const started = await repo.startWorkout(null);
    await repo.addExercise(started.workout.id, bench.id);
    let detail = await repo.addExercise(started.workout.id, plank.id);
    const [benchEntry, plankEntry] = detail.exercises;
    detail = await repo.addSet(
      started.workout.id,
      benchEntry.workoutExercise.id,
      {
        weightKg: 60,
        reps: 8,
      },
    );
    const setId = detail.exercises[0].sets[0].id;
    const before = detail;

    // Re-saving identical measurements (e.g. a form blur) is not an
    // edit: per-record sync must not see a phantom change.
    detail = await repo.updateSet(started.workout.id, setId, {
      weightKg: 60,
      reps: 8,
    });
    expect(detail.exercises[0].sets[0].updatedAt).toBe(
      before.exercises[0].sets[0].updatedAt,
    );
    expect(detail.workout.updatedAt).toBe(before.workout.updatedAt);

    // Moving an exercise to the position it already occupies (or a
    // clamped index that lands there) likewise changes nothing.
    detail = await repo.moveExercise(
      started.workout.id,
      plankEntry.workoutExercise.id,
      99,
    );
    expect(detail.exercises.map((e) => e.exercise.name)).toEqual([
      'Bench Press',
      'Plank',
    ]);
    expect(detail.exercises[0].workoutExercise.updatedAt).toBe(
      before.exercises[0].workoutExercise.updatedAt,
    );
    expect(detail.exercises[1].workoutExercise.updatedAt).toBe(
      before.exercises[1].workoutExercise.updatedAt,
    );
    expect(detail.workout.updatedAt).toBe(before.workout.updatedAt);

    // A real move still applies; only rows whose position changed
    // get a new updated_at.
    detail = await repo.moveExercise(
      started.workout.id,
      plankEntry.workoutExercise.id,
      0,
    );
    expect(detail.exercises.map((e) => e.exercise.name)).toEqual([
      'Plank',
      'Bench Press',
    ]);
    expect(detail.workout.updatedAt).not.toBe(before.workout.updatedAt);
    db.close();
  });
});

describe('title/notes normalisation (SQLite store)', () => {
  it('trims text, stores blank as null, and padded rename is a no-op', async () => {
    const db = new DatabaseSync(':memory:');
    seedExercises(db, [bench, plank]);
    const repo = harness(db);
    await repo.ensureSchema();
    const started = await repo.startWorkout(null, {
      title: '  Push day  ',
      notes: '   ',
      exercises: [{ exerciseId: bench.id, notes: '  Pause at chest ' }],
    });
    expect(started.workout.title).toBe('Push day');
    expect(started.workout.notes).toBeNull();
    expect(started.exercises[0].workoutExercise.notes).toBe('Pause at chest');

    const before = started.workout.updatedAt;
    let detail = await repo.renameWorkout(started.workout.id, ' Push day ');
    expect(detail.workout.title).toBe('Push day');
    expect(detail.workout.updatedAt).toBe(before);

    detail = await repo.addExercise(started.workout.id, plank.id, {
      notes: '  ',
    });
    expect(detail.exercises[1].workoutExercise.notes).toBeNull();

    const finished = await repo.finishWorkout(started.workout.id, '   ');
    expect(finished.workout.title).toBeNull();
    const entries = historyEntries(
      await repo.listHistory(null),
      new Date('2026-12-12T09:00:00.000Z'),
      (date) => `Workout ${date}`,
    );
    expect(entries[0].title).toBe('Workout 2026-12-12');
    db.close();
  });
});

/**
 * The device fires writes without waiting for the one before it: a field's
 * `onChangeText` starts a write per keystroke, and two characters arrive about
 * fifty milliseconds apart. The suite never saw the failure because every test
 * awaited each write before starting the next one, and the device does not
 * (#240: Sets 0/0 at log-session-exercise, a set row that was never created).
 *
 * These deliberately do not await the first write. A store that serialises its
 * writes at the boundary passes; one that lets two transactions overlap fails
 * with "cannot start a transaction within a transaction".
 */
describe('writes issued back to back, the way a keyboard issues them', () => {
  async function benchWithSet() {
    const db = new DatabaseSync(':memory:');
    seedExercises(db, [bench]);
    const repo = harness(db);
    await repo.ensureSchema();
    const started = await repo.startWorkout(null);
    const detail = await repo.addExercise(started.workout.id, bench.id);
    const entry = detail.exercises[0].workoutExercise.id;
    const withSet = await repo.addSet(started.workout.id, entry, {
      weightKg: 60,
      reps: 8,
    });
    return {
      db,
      repo,
      workoutId: started.workout.id,
      entryId: entry,
      setId: withSet.exercises[0].sets[0].id,
    };
  }

  it('lands both sets when the second add starts before the first finishes', async () => {
    const { db, repo, workoutId, entryId } = await benchWithSet();
    const first = repo.addSet(workoutId, entryId, { weightKg: 62.5, reps: 8 });
    const second = repo.addSet(workoutId, entryId, { weightKg: 65, reps: 6 });
    await Promise.all([first, second]);

    const detail = await repo.getWorkout(workoutId);
    expect(detail?.exercises[0].sets).toHaveLength(3);
    expect(detail?.exercises[0].sets.map((set) => set.weightKg)).toEqual([
      60, 62.5, 65,
    ]);
    db.close();
  });

  it('reads back what a keystroke wrote, even when the read comes first', async () => {
    // The screen's shape: `onSetFieldChange` starts a write and does not await
    // it (`void run(...)`), then the next render reads the store. A read that
    // overtakes the queued write returns the value from before the keystroke,
    // which is what a field showing an older number looks like on a device.
    const { db, repo, workoutId, setId } = await benchWithSet();
    const pending = repo.updateSet(workoutId, setId, { weightKg: 80 });
    const readBack = await repo.getWorkout(workoutId);

    expect(readBack?.exercises[0].sets[0].weightKg).toBe(80);
    await pending;
    db.close();
  });

  it('applies the last keystroke last, even when two are in flight', async () => {
    // `run()` applies whatever detail the write resolved with. Two keystrokes
    // in flight must apply in the order they were typed, or the field settles
    // on the earlier character.
    const { db, repo, workoutId, setId } = await benchWithSet();
    type Detail = Awaited<ReturnType<typeof repo.getWorkout>>;
    const applied: (number | null)[] = [];
    const apply = (detail: Detail) => {
      applied.push(detail?.exercises[0].sets[0].weightKg ?? null);
    };
    const run = async (action: () => Promise<Detail>) => {
      apply(await action());
    };
    void run(() => repo.updateSet(workoutId, setId, { weightKg: 8 }));
    void run(() => repo.updateSet(workoutId, setId, { weightKg: 80 }));
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(applied.at(-1)).toBe(80);
    db.close();
  });

  it('reports the values it persisted, not the ones it was handed', async () => {
    // The capture harness verifies a tap by the line it produces, so the line
    // has to come from the row that was written. Asserted against the store
    // rather than against the call, so a log that reports its argument while
    // the write drops a field fails here (#240).
    const { db, repo, workoutId, setId } = await benchWithSet();
    const logged: string[] = [];
    const spy = vi
      .spyOn(console, 'log')
      .mockImplementation((...args: unknown[]) => {
        logged.push(args.map(String).join(' '));
      });

    await repo.updateSet(workoutId, setId, { weightKg: 80, reps: 12 });

    const saved = await repo.getWorkout(workoutId);
    const set = saved?.exercises[0].sets[0];
    expect(logged).toContain(
      `[workout] set: id=${setId} weight=${set?.weightKg} reps=${set?.reps}`,
    );
    expect(set?.weightKg).toBe(80);
    spy.mockRestore();
    db.close();
  });

  it('ends on the last keystroke when two edits overlap', async () => {
    const { db, repo, workoutId, setId } = await benchWithSet();
    const first = repo.updateSet(workoutId, setId, { reps: 2 });
    const second = repo.updateSet(workoutId, setId, { reps: 21 });
    await Promise.all([first, second]);

    const detail = await repo.getWorkout(workoutId);
    expect(detail?.exercises[0].sets[0].reps).toBe(21);
    db.close();
  });
});
