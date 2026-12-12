import { describe, expect, it } from 'vitest';
import type { Exercise } from '../types';
import { createInMemoryWorkoutRepository } from './in-memory-repository';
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

function harness() {
  let tick = 0;
  let id = 0;
  const base = Date.parse('2026-12-12T07:00:00.000Z');
  return createInMemoryWorkoutRepository({
    exercises: [bench, plank],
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
    const restored = await repo.getActiveWorkout();
    expect(restored?.workout.id).toBe(started.workout.id);
    expect(restored?.exercises).toHaveLength(2);

    const finished = await repo.finishWorkout(started.workout.id, 'Push day');
    expect(finished.workout.status).toBe('finished');
    expect(await repo.getActiveWorkout()).toBeNull();

    const entries = historyEntries(
      await repo.listHistory(),
      new Date('2026-12-12T09:00:00.000Z'),
    );
    expect(entries).toHaveLength(1);
    expect(entries[0].title).toBe('Push day');
    expect(entries[0].summary.exerciseCount).toBe(2);
    expect(entries[0].summary.completedSetCount).toBe(1);
    expect(entries[0].summary.volumeKg).toBe(480);

    // Previous hints come from that finished workout, by set position.
    const next = await repo.startWorkout(null);
    expect(await repo.previousHints(bench.id, next.workout.id)).toEqual([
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
    expect(await repo.getActiveWorkout()).toBeNull();
    expect(await repo.getWorkout(started.workout.id)).toBeNull();
    expect(await repo.listHistory()).toEqual([]);
  });

  it('starts a routine workout atomically with source and planned sets', async () => {
    const repo = harness();
    const detail = await repo.startWorkout(null, {
      sourceRoutineId: '44444444-4444-4444-8444-444444444444',
      title: 'Push day',
      notes: 'Routine notes',
      exercises: [
        {
          exerciseId: bench.id,
          restSeconds: 90,
          notes: 'Pause at chest',
          sets: [{ weightKg: 60, reps: 8 }],
        },
      ],
    });
    expect(detail.workout.sourceRoutineId).toBe(
      '44444444-4444-4444-8444-444444444444',
    );
    expect(detail.workout.notes).toBe('Routine notes');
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
          'max-routines': 5,
          'max-exercises-per-workout': 3,
          'max-custom-exercises': 10,
        },
      }),
    ).toEqual({ allowed: false, reason: 'limit-exceeded', limit: 3 });
    expect(
      canAddExercise(2, {
        limits: {
          'max-routines': 5,
          'max-exercises-per-workout': 3,
          'max-custom-exercises': 10,
        },
      }),
    ).toEqual({ allowed: true });
  });
});
