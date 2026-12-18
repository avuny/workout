import { describe, expect, it } from 'vitest';
import type { Exercise } from '../types';
import {
  createInMemoryWorkoutRepository,
  type InMemoryWorkoutStore,
} from './in-memory-repository';
import { canAddExercise, historyEntries } from './workout-logic';

const bench: Exercise = {
  id: '11111111-1111-4111-8111-111111111111',
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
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

const ownerA = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const ownerB = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

const customA: Exercise = {
  ...bench,
  id: '55555555-5555-4555-8555-555555555555',
  name: 'A Custom Row',
  isCustom: true,
  ownerUserId: ownerA,
};

const customB: Exercise = {
  ...bench,
  id: '66666666-6666-4666-8666-666666666666',
  name: 'B Custom Row',
  isCustom: true,
  ownerUserId: ownerB,
};

function harness(exercises: Exercise[] = [bench, plank]) {
  let tick = 0;
  let id = 0;
  const base = Date.parse('2026-12-12T07:00:00.000Z');
  return createInMemoryWorkoutRepository({
    exercises,
    now: () => new Date(base + tick++ * 60_000),
    newId: () => `33333333-3333-4333-8333-${String(++id).padStart(12, '0')}`,
  });
}

describe('workout logging flow', () => {
  it('logs a workout start to finish and lands it in history', async () => {
    const repo = harness();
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
      {
        durationSeconds: 45,
      },
    );

    const benchSet = detail.exercises[0].sets[0];
    detail = await repo.completeSet(started.workout.id, benchSet.id);
    expect(detail.exercises[0].sets[0].completedAt).not.toBeNull();
    // Completing a set starts the default 120s rest timer.
    expect(detail.workout.restDurationSeconds).toBe(120);
    expect(detail.workout.restEndsAt).not.toBeNull();

    // Relaunch restore reads the same active workout back.
    const restored = await repo.getActiveWorkout(null);
    expect(restored?.workout.id).toBe(started.workout.id);
    expect(restored?.exercises).toHaveLength(2);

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
    expect(entries[0].summary.exerciseCount).toBe(2);
    expect(entries[0].summary.completedSetCount).toBe(1);
    expect(entries[0].summary.volumeKg).toBe(480);

    // Previous hints come from that finished workout, by set position.
    const next = await repo.startWorkout(null);
    expect(await repo.previousHints(null, bench.id, next.workout.id)).toEqual([
      {
        weightKg: 60,
        reps: 8,
        durationSeconds: null,
        distanceMeters: null,
      },
    ]);
  });

  it('refuses to complete a set missing its exercise-type inputs', async () => {
    const repo = harness();
    const started = await repo.startWorkout(null);
    let detail = await repo.addExercise(started.workout.id, bench.id);
    detail = await repo.addSet(
      started.workout.id,
      detail.exercises[0].workoutExercise.id,
      { weightKg: 60 },
    );
    await expect(
      repo.completeSet(started.workout.id, detail.exercises[0].sets[0].id),
    ).rejects.toMatchObject({ code: 'set-incomplete' });
  });

  it('reorders and removes exercises and sets with positions rewritten', async () => {
    const repo = harness();
    const started = await repo.startWorkout(null);
    await repo.addExercise(started.workout.id, bench.id);
    let detail = await repo.addExercise(started.workout.id, plank.id);
    detail = await repo.moveExercise(
      started.workout.id,
      detail.exercises[1].workoutExercise.id,
      0,
    );
    expect(detail.exercises.map((entry) => entry.exercise.name)).toEqual([
      'Plank',
      'Bench Press',
    ]);
    expect(
      detail.exercises.map((entry) => entry.workoutExercise.position),
    ).toEqual([0, 1]);

    detail = await repo.removeExercise(
      started.workout.id,
      detail.exercises[0].workoutExercise.id,
    );
    expect(detail.exercises.map((entry) => entry.exercise.name)).toEqual([
      'Bench Press',
    ]);
    expect(detail.exercises[0].workoutExercise.position).toBe(0);
  });

  it('discard tombstones the active workout and clears active state', async () => {
    const repo = harness();
    const started = await repo.startWorkout(null);
    await repo.addExercise(started.workout.id, bench.id);
    await repo.discardWorkout(started.workout.id);
    expect(await repo.getActiveWorkout(null)).toBeNull();
    expect(await repo.getWorkout(started.workout.id)).toBeNull();
    expect(await repo.listHistory(null)).toEqual([]);
  });

  it('starts a template workout atomically with source and planned sets', async () => {
    const repo = harness();
    const detail = await repo.startWorkout(null, {
      sourceTemplateId: '44444444-4444-4444-8444-444444444444',
      title: 'Push day',
      notes: 'Template notes',
      exercises: [
        {
          exerciseId: bench.id,
          restSeconds: 90,
          notes: 'Pause at chest',
          sets: [{ weightKg: 60, reps: 8 }],
        },
      ],
    });
    expect(detail.workout.sourceTemplateId).toBe(
      '44444444-4444-4444-8444-444444444444',
    );
    expect(detail.workout.notes).toBe('Template notes');
    expect(detail.exercises[0].workoutExercise.restSeconds).toBe(90);
    expect(detail.exercises[0].workoutExercise.notes).toBe('Pause at chest');
    expect(detail.exercises[0].sets[0]).toMatchObject({
      weightKg: 60,
      reps: 8,
      completedAt: null,
    });
  });

  it('persists the weight-unit display setting, defaulting to kg', async () => {
    const repo = harness();
    expect(await repo.getWeightUnit()).toBe('kg');
    await repo.setWeightUnit('lb');
    expect(await repo.getWeightUnit()).toBe('lb');
  });
});

describe('entitlement limit gate', () => {
  it('checks the limit key, never a plan name', () => {
    expect(canAddExercise(3, null)).toEqual({ allowed: true });
    expect(
      canAddExercise(3, {
        limits: {
          'max-templates': 5,
          'max-exercises-per-workout': 3,
          'max-custom-exercises': 10,
        },
      }),
    ).toEqual({ allowed: false, reason: 'limit-exceeded', limit: 3 });
    expect(
      canAddExercise(2, {
        limits: {
          'max-templates': 5,
          'max-exercises-per-workout': 3,
          'max-custom-exercises': 10,
        },
      }),
    ).toEqual({ allowed: true });
  });
});
describe('owner scoping (agent-019 draft review finding 1)', () => {
  it("picker returns catalog plus own custom rows, never another account's", async () => {
    const repo = harness([bench, plank, customA, customB]);
    const forA = await repo.listPickerExercises(ownerA);
    expect(forA.map((exercise) => exercise.name)).toEqual([
      'A Custom Row',
      'Bench Press',
      'Plank',
    ]);
    const forGuest = await repo.listPickerExercises(null);
    expect(forGuest.map((exercise) => exercise.name)).toEqual([
      'Bench Press',
      'Plank',
    ]);
  });

  it('active workout, history and hints are owner-scoped', async () => {
    const repo = harness([bench, plank, customA, customB]);
    const aWorkout = await repo.startWorkout(ownerA);
    expect(await repo.getActiveWorkout(ownerB)).toBeNull();
    expect((await repo.getActiveWorkout(ownerA))?.workout.id).toBe(
      aWorkout.workout.id,
    );
    // Another owner can hold their own active workout on the device.
    const bWorkout = await repo.startWorkout(ownerB);
    await expect(
      repo.addExercise(bWorkout.workout.id, customA.id),
    ).rejects.toMatchObject({ code: 'exercise-not-found' });

    let detail = await repo.addExercise(aWorkout.workout.id, bench.id);
    detail = await repo.addSet(
      aWorkout.workout.id,
      detail.exercises[0].workoutExercise.id,
      { weightKg: 60, reps: 8 },
    );
    await repo.completeSet(aWorkout.workout.id, detail.exercises[0].sets[0].id);
    await repo.finishWorkout(aWorkout.workout.id);
    expect(await repo.listHistory(ownerB)).toEqual([]);
    expect(await repo.listHistory(ownerA)).toHaveLength(1);
    expect(
      await repo.previousHints(ownerB, bench.id, bWorkout.workout.id),
    ).toEqual([]);
    expect(
      await repo.previousHints(ownerA, bench.id, bWorkout.workout.id),
    ).toHaveLength(1);
  });
});

describe('status guards (agent-019 draft review finding 2)', () => {
  it('deleteHistoryWorkout refuses an active workout', async () => {
    const repo = harness();
    const started = await repo.startWorkout(null);
    await expect(
      repo.deleteHistoryWorkout(started.workout.id),
    ).rejects.toMatchObject({ code: 'workout-not-finished' });
    expect((await repo.getActiveWorkout(null))?.workout.id).toBe(
      started.workout.id,
    );
  });

  it('structural edits are active-only; history edit is measurements, rename, delete', async () => {
    const repo = harness();
    const started = await repo.startWorkout(null);
    let detail = await repo.addExercise(started.workout.id, bench.id);
    detail = await repo.addSet(
      started.workout.id,
      detail.exercises[0].workoutExercise.id,
      { weightKg: 60, reps: 8 },
    );
    const setId = detail.exercises[0].sets[0].id;
    await repo.completeSet(started.workout.id, setId);
    await repo.finishWorkout(started.workout.id);

    await expect(
      repo.addExercise(started.workout.id, plank.id),
    ).rejects.toMatchObject({ code: 'workout-not-active' });
    await expect(
      repo.addSet(started.workout.id, detail.exercises[0].workoutExercise.id, {
        weightKg: 65,
        reps: 5,
      }),
    ).rejects.toMatchObject({ code: 'workout-not-active' });
    await expect(
      repo.removeSet(started.workout.id, setId),
    ).rejects.toMatchObject({ code: 'workout-not-active' });
    await expect(
      repo.uncompleteSet(started.workout.id, setId),
    ).rejects.toMatchObject({ code: 'workout-not-active' });
    // History edit still works.
    const edited = await repo.updateSet(started.workout.id, setId, {
      weightKg: 62.5,
    });
    expect(edited.exercises[0].sets[0].weightKg).toBe(62.5);
    const renamed = await repo.renameWorkout(started.workout.id, 'Edited');
    expect(renamed.workout.title).toBe('Edited');
    await repo.deleteHistoryWorkout(started.workout.id);
    expect(await repo.listHistory(null)).toEqual([]);
  });
});

describe('tombstoned child guards (parity with the SQLite store)', () => {
  it('refuses operations on tombstoned sets and entries', async () => {
    const repo = harness();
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
    const after = await repo.getWorkout(started.workout.id);
    expect(after?.exercises.map((entry) => entry.exercise.id)).toEqual([
      bench.id,
    ]);
  });
});

describe('measurement validation at the repository boundary (finding 3)', () => {
  it('refuses invalid and off-matrix values on add and template start', async () => {
    const repo = harness();
    const started = await repo.startWorkout(null);
    const detail = await repo.addExercise(started.workout.id, bench.id);
    const entryId = detail.exercises[0].workoutExercise.id;
    await expect(
      repo.addSet(started.workout.id, entryId, { weightKg: -5, reps: 8 }),
    ).rejects.toMatchObject({ code: 'set-invalid' });
    await expect(
      repo.addSet(started.workout.id, entryId, {
        weightKg: 60,
        reps: 8,
        distanceMeters: -100,
      }),
    ).rejects.toMatchObject({ code: 'set-invalid' });
    await repo.discardWorkout(started.workout.id);
    await expect(
      repo.startWorkout(null, {
        exercises: [
          {
            exerciseId: bench.id,
            sets: [{ weightKg: 60, durationSeconds: 30 }],
          },
        ],
      }),
    ).rejects.toMatchObject({ code: 'set-invalid' });
    // Atomic: the refused template start created nothing.
    expect(await repo.getActiveWorkout(null)).toBeNull();
  });

  it('a completed set cannot be edited into an incomplete state', async () => {
    const repo = harness();
    const started = await repo.startWorkout(null);
    let detail = await repo.addExercise(started.workout.id, bench.id);
    detail = await repo.addSet(
      started.workout.id,
      detail.exercises[0].workoutExercise.id,
      { weightKg: 60, reps: 8 },
    );
    const setId = detail.exercises[0].sets[0].id;
    await repo.completeSet(started.workout.id, setId);
    await expect(
      repo.updateSet(started.workout.id, setId, { reps: null }),
    ).rejects.toMatchObject({ code: 'set-invalid' });
    const after = await repo.getWorkout(started.workout.id);
    expect(after?.exercises[0].sets[0].reps).toBe(8);
  });
});

describe('previous hints and rest ownership (findings 4 and 5)', () => {
  it('incomplete latest workout does not shadow completed hints; duplicate entry with most completed sets wins', async () => {
    const repo = harness();
    // Older finished workout: bench twice, second entry has 2 completed.
    const older = await repo.startWorkout(null);
    await repo.addExercise(older.workout.id, bench.id);
    let detail = await repo.addExercise(older.workout.id, bench.id);
    const [first, second] = detail.exercises;
    detail = await repo.addSet(older.workout.id, first.workoutExercise.id, {
      weightKg: 50,
      reps: 5,
    });
    await repo.completeSet(older.workout.id, detail.exercises[0].sets[0].id);
    detail = await repo.addSet(older.workout.id, second.workoutExercise.id, {
      weightKg: 60,
      reps: 8,
    });
    await repo.completeSet(older.workout.id, detail.exercises[1].sets[0].id);
    detail = await repo.addSet(older.workout.id, second.workoutExercise.id, {
      weightKg: 60,
      reps: 6,
    });
    await repo.completeSet(older.workout.id, detail.exercises[1].sets[1].id);
    await repo.finishWorkout(older.workout.id);

    // Newer finished workout: bench present but nothing completed.
    const newer = await repo.startWorkout(null);
    detail = await repo.addExercise(newer.workout.id, bench.id);
    await repo.addSet(
      newer.workout.id,
      detail.exercises[0].workoutExercise.id,
      {
        weightKg: 100,
        reps: 1,
      },
    );
    await repo.finishWorkout(newer.workout.id);

    const current = await repo.startWorkout(null);
    expect(
      await repo.previousHints(null, bench.id, current.workout.id),
    ).toEqual([
      { weightKg: 60, reps: 8, durationSeconds: null, distanceMeters: null },
      { weightKg: 60, reps: 6, durationSeconds: null, distanceMeters: null },
    ]);
  });

  it('uncompleting an earlier set keeps the running rest; uncompleting the latest clears it', async () => {
    const repo = harness();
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
    detail = await repo.uncompleteSet(started.workout.id, firstSet);
    expect(detail.workout.restEndsAt).not.toBeNull();
    detail = await repo.uncompleteSet(started.workout.id, secondSet);
    expect(detail.workout.restEndsAt).toBeNull();
  });

  it('removing an earlier set keeps the running rest; removing the latest set or its exercise clears it', async () => {
    const repo = harness();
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
    // Same ownership when the whole exercise entry is removed.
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
  });
});

describe('rest ownership at equal completion timestamps', () => {
  it('completions in the same millisecond stay ordered, so clearing the earlier set keeps the later rest', async () => {
    let id = 0;
    const repo = createInMemoryWorkoutRepository({
      exercises: [bench],
      now: () => new Date('2026-12-12T07:00:00.000Z'),
      newId: () => `33333333-3333-4333-8333-${String(++id).padStart(12, '0')}`,
    });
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
  });
});

describe('tombstoned exercise (spec R3)', () => {
  it('picker excludes it and add refuses, but history keeps the joined name', async () => {
    const mutableBench = { ...bench };
    const repo = harness([mutableBench, plank]);
    const started = await repo.startWorkout(null);
    let detail = await repo.addExercise(started.workout.id, bench.id);
    detail = await repo.addSet(
      started.workout.id,
      detail.exercises[0].workoutExercise.id,
      { weightKg: 60, reps: 8 },
    );
    await repo.completeSet(started.workout.id, detail.exercises[0].sets[0].id);
    await repo.finishWorkout(started.workout.id);
    // Catalog/custom row is tombstoned after the workout was logged.
    mutableBench.deletedAt = '2026-12-12T09:00:00.000Z';
    expect((await repo.listPickerExercises(null)).map((e) => e.name)).toEqual([
      'Plank',
    ]);
    const next = await repo.startWorkout(null);
    await expect(
      repo.addExercise(next.workout.id, bench.id),
    ).rejects.toMatchObject({
      code: 'exercise-not-found',
    });
    const history = await repo.listHistory(null);
    expect(history).toHaveLength(1);
    expect(history[0].exercises[0].exercise.name).toBe('Bench Press');
  });
});

describe('rest duration validation at the repository boundary', () => {
  it('refuses non-finite, non-integer and non-positive restSeconds on add and template start', async () => {
    const repo = harness();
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
        exercises: [{ exerciseId: bench.id, restSeconds: Number.NaN }],
      }),
    ).rejects.toMatchObject({ code: 'rest-invalid' });
    // Atomic: the refused template start created nothing.
    expect(await repo.getActiveWorkout(null)).toBeNull();
  });
});

describe('move index validation at the repository boundary', () => {
  it('refuses non-finite and non-integer toIndex, order unchanged; out-of-range integers clamp', async () => {
    const repo = harness();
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
    detail = await repo.moveExercise(started.workout.id, plankEntryId, -5);
    expect(detail.exercises.map((e) => e.exercise.name)).toEqual([
      'Plank',
      'Bench Press',
    ]);
  });
});

describe('complete/uncomplete idempotency at the repository boundary', () => {
  it('re-completing keeps the original completedAt and running rest; uncompleting an incomplete set is a no-op', async () => {
    const repo = harness();
    const started = await repo.startWorkout(null);
    let detail = await repo.addExercise(started.workout.id, bench.id);
    const entryId = detail.exercises[0].workoutExercise.id;
    detail = await repo.addSet(started.workout.id, entryId, {
      weightKg: 60,
      reps: 8,
    });
    const setId = detail.exercises[0].sets[0].id;

    // Uncomplete before complete: nothing changes, no updated_at churn.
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

    // A stale double-tap/retry must not re-stamp completion (which
    // would also steal rest ownership) or restart the rest timer.
    detail = await repo.completeSet(started.workout.id, setId);
    expect(detail.exercises[0].sets[0].completedAt).toBe(completedAt);
    expect(detail.workout.restEndsAt).toBe(restEndsAt);
    expect(detail.workout.updatedAt).toBe(workoutUpdatedAt);
  });
});

describe('skip-rest/rename idempotency at the repository boundary', () => {
  it('skipping with no rest running and renaming to the same title are no-ops', async () => {
    const repo = harness();
    const started = await repo.startWorkout(null, { title: 'Push day' });
    const before = started.workout.updatedAt;

    // No rest is running: a stale double-tap must not churn updated_at,
    // or per-record sync sees a change that never happened.
    let detail = await repo.skipRest(started.workout.id);
    expect(detail.workout.restEndsAt).toBeNull();
    expect(detail.workout.updatedAt).toBe(before);

    detail = await repo.renameWorkout(started.workout.id, 'Push day');
    expect(detail.workout.title).toBe('Push day');
    expect(detail.workout.updatedAt).toBe(before);

    // Real changes still apply and bump updated_at.
    detail = await repo.renameWorkout(started.workout.id, 'Pull day');
    expect(detail.workout.title).toBe('Pull day');
    expect(detail.workout.updatedAt).not.toBe(before);
  });
});

describe('earlier child tombstones keep their timestamps', () => {
  it('discard does not re-stamp children removed earlier, and rename after discard refuses', async () => {
    const store: InMemoryWorkoutStore = {
      exercises: [bench, plank],
      workouts: [],
      workoutExercises: [],
      sets: [],
      weightUnit: 'kg',
    };
    let tick = 0;
    let id = 0;
    const base = Date.parse('2026-12-12T07:00:00.000Z');
    const repo = createInMemoryWorkoutRepository({
      store,
      now: () => new Date(base + tick++ * 60_000),
      newId: () => `33333333-3333-4333-8333-${String(++id).padStart(12, '0')}`,
    });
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

    // Plank entry + set tombstoned here; discard later must keep both
    // timestamps, or per-record sync sees a newer child deletion than
    // the one that happened (same class agent-021 fixed in PR #22).
    await repo.removeExercise(
      started.workout.id,
      plankEntry.workoutExercise.id,
    );
    const plankRow = store.workoutExercises.find(
      (row) => row.id === plankEntry.workoutExercise.id,
    )!;
    const plankSet = store.sets.find(
      (row) => row.workoutExerciseId === plankEntry.workoutExercise.id,
    )!;
    const removedAt = plankRow.deletedAt;
    expect(removedAt).not.toBeNull();
    expect(plankSet.deletedAt).toBe(removedAt);

    await repo.discardWorkout(started.workout.id);
    expect(plankRow.deletedAt).toBe(removedAt);
    expect(plankRow.updatedAt).toBe(removedAt);
    expect(plankSet.deletedAt).toBe(removedAt);
    expect(plankSet.updatedAt).toBe(removedAt);
    // Live children still tombstone at discard time.
    const benchRow = store.workoutExercises.find(
      (row) => row.id === benchEntry.workoutExercise.id,
    )!;
    expect(benchRow.deletedAt).not.toBeNull();
    expect(benchRow.deletedAt).not.toBe(removedAt);

    // A discarded workout is a tombstone: rename refuses, it does not
    // silently edit a deleted record (agent-019 minor on PR #21).
    await expect(
      repo.renameWorkout(started.workout.id, 'Ghost'),
    ).rejects.toMatchObject({ code: 'workout-not-found' });
  });
});

describe('same-value update / same-position move are no-ops', () => {
  it('does not churn updated_at when nothing changes', async () => {
    const repo = harness();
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
  });
});

describe('title/notes normalisation at the repository boundary', () => {
  it('trims text, stores blank as null, and padded rename is a no-op', async () => {
    const repo = harness();
    // Same rule agent-021 applies to template drafts (PR #22): text is
    // trimmed and blank means absent, so a whitespace title can never
    // defeat the derived History title or churn updated_at.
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

    // Finishing with a blank title clears it; History derives one.
    const finished = await repo.finishWorkout(started.workout.id, '   ');
    expect(finished.workout.title).toBeNull();
    const entries = historyEntries(
      await repo.listHistory(null),
      new Date('2026-12-12T09:00:00.000Z'),
        (date) => `Workout ${date}`,
    );
    expect(entries[0].title).toBe('Workout 2026-12-12');
  });
});
