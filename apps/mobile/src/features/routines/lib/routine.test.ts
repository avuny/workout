import { describe, expect, it } from 'vitest';
import type { ExerciseType, RoutineDraft, WorkoutShape } from '../types';
import {
  canCreateRoutine,
  draftToRoutine,
  isRoutineDraftDirty,
  listRoutines,
  moveItem,
  normalizeRoutineDraft,
  routineToDraft,
  routineToStartedWorkout,
  routineToStartWorkoutInput,
  summarizeRoutine,
  updateRoutineFromWorkout,
  validateRoutineDraft,
  workoutToRoutine,
  type RoutineWriteContext,
} from './routine';

const SQUAT = '11111111-1111-4111-8111-111111111111';
const PLANK = '22222222-2222-4222-8222-222222222222';
const TYPES: Record<string, ExerciseType> = {
  [SQUAT]: 'weight-reps',
  [PLANK]: 'duration',
};
const NOW = '2026-12-12T09:00:00.000Z';

function context(): RoutineWriteContext {
  let next = 0;
  return {
    newId: () => `00000000-0000-4000-8000-${String(++next).padStart(12, '0')}`,
    now: NOW,
    ownerUserId: null,
  };
}

function draft(): RoutineDraft {
  return {
    title: '  Leg day  ',
    notes: '  Heavy  ',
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
          {
            weightKg: 100,
            reps: 5,
            durationSeconds: null,
            distanceMeters: null,
          },
          {
            weightKg: null,
            reps: null,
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

describe('routine draft', () => {
  it('normalizes text and drops all-null target sets', () => {
    const normalized = normalizeRoutineDraft(draft());
    expect(normalized.title).toBe('Leg day');
    expect(normalized.notes).toBe('Heavy');
    expect(normalized.exercises[0]?.sets).toHaveLength(2);
  });

  it('validates title, exercises, rest and target fields by exercise type', () => {
    expect(validateRoutineDraft(draft(), TYPES)).toEqual([]);
    const bad: RoutineDraft = {
      title: ' ',
      notes: null,
      exercises: [
        {
          exerciseId: PLANK,
          restSeconds: 0,
          notes: null,
          sets: [
            {
              weightKg: 10,
              reps: 0,
              durationSeconds: -1,
              distanceMeters: null,
            },
          ],
        },
        { exerciseId: 'missing', restSeconds: 60, notes: null, sets: [] },
      ],
    };
    const paths = validateRoutineDraft(bad, TYPES).map((error) => error.path);
    expect(paths).toContain('title');
    expect(paths).toContain('exercises.0.restSeconds');
    expect(paths).toContain('exercises.0.sets.0.weightKg');
    expect(paths).toContain('exercises.0.sets.0.reps');
    expect(paths).toContain('exercises.0.sets.0.durationSeconds');
    expect(paths).toContain('exercises.1.exerciseId');
    expect(
      validateRoutineDraft(
        { title: 'x', notes: null, exercises: [] },
        TYPES,
      ).map((error) => error.path),
    ).toContain('exercises');
  });

  it('detects unsaved changes against the normalized original', () => {
    const original = draft();
    expect(isRoutineDraftDirty(original, draft())).toBe(false);
    const edited = draft();
    edited.title = 'Leg day B';
    expect(isRoutineDraftDirty(original, edited)).toBe(true);
  });

  it('reorders without mutating the input', () => {
    const items = ['a', 'b', 'c'];
    expect(moveItem(items, 0, 2)).toEqual(['b', 'c', 'a']);
    expect(items).toEqual(['a', 'b', 'c']);
    expect(moveItem(items, 5, 0)).toEqual(items);
  });
});

describe('entitlement limit', () => {
  it('does not block when no limit is supplied yet', () => {
    expect(canCreateRoutine(99, undefined)).toEqual({
      allowed: true,
      limit: null,
      count: 99,
    });
    expect(canCreateRoutine(99, {})).toEqual({
      allowed: true,
      limit: null,
      count: 99,
    });
  });

  it('blocks only new creation beyond a supplied max-routines limit', () => {
    expect(canCreateRoutine(2, { 'max-routines': 3 }).allowed).toBe(true);
    expect(canCreateRoutine(3, { 'max-routines': 3 }).allowed).toBe(false);
  });
});

describe('routine acceptance flow (pure logic)', () => {
  it('create, start, edit workout, routine unchanged, decline, then accept', () => {
    const ctx = context();
    const routine = draftToRoutine(draft(), ctx);
    expect(routine.title).toBe('Leg day');
    expect(routine.exercises.map((exercise) => exercise.position)).toEqual([
      0, 1,
    ]);
    expect(routine.exercises[0]?.sets.map((set) => set.position)).toEqual([
      0, 1,
    ]);

    const workout = routineToStartedWorkout(routine, ctx);
    expect(workout.status).toBe('active');
    expect(workout.sourceRoutineId).toBe(routine.id);
    // Lossless notes: routine and per-exercise notes copy to the workout.
    expect(workout.notes).toBe('Heavy');
    expect(workout.exercises[1]?.notes).toBe('Brace');
    expect(routineToStartWorkoutInput(routine)).toMatchObject({
      sourceRoutineId: routine.id,
      title: 'Leg day',
      notes: 'Heavy',
      exercises: [
        { exerciseId: SQUAT, restSeconds: 180, notes: null },
        { exerciseId: PLANK, restSeconds: 60, notes: 'Brace' },
      ],
    });
    expect(workout.exercises[0]?.sets[0]).toMatchObject({
      weightKg: 100,
      reps: 5,
      completedAt: null,
    });
    expect(workout.exercises[0]?.id).not.toBe(routine.exercises[0]?.id);

    // Edit during the workout: heavier squat, extra set, plank removed.
    const finished: WorkoutShape = {
      ...workout,
      status: 'finished',
      notes: 'Felt strong',
      finishedAt: '2026-12-12T10:00:00.000Z',
      exercises: workout.exercises
        .filter((exercise) => exercise.exerciseId === SQUAT)
        .map((exercise) => ({
          ...exercise,
          notes: 'Belt on top set',
          sets: exercise.sets.map((set, index) => ({
            ...set,
            weightKg: index === 0 ? 110 : set.weightKg,
            completedAt: '2026-12-12T09:30:00.000Z',
          })),
        })),
    };

    // Routine unchanged by workout edits, and decline writes nothing.
    expect(routine.exercises).toHaveLength(2);
    expect(routine.exercises[0]?.sets[0]?.weightKg).toBe(100);
    expect(updateRoutineFromWorkout(routine, finished, false, ctx)).toBe(
      routine,
    );

    // Accept: routine reflects the finished workout, identity kept.
    const updated = updateRoutineFromWorkout(routine, finished, true, ctx);
    expect(updated.id).toBe(routine.id);
    expect(updated.title).toBe('Leg day');
    expect(updated.notes).toBe('Felt strong');
    expect(updated.exercises[0]?.notes).toBe('Belt on top set');
    expect(updated.exercises).toHaveLength(1);
    expect(updated.exercises[0]?.sets[0]?.weightKg).toBe(110);
    expect(routineToDraft(updated).exercises[0]?.sets).toHaveLength(2);
  });

  it('saves a finished workout as a new routine and rejects an active one', () => {
    const ctx = context();
    const routine = draftToRoutine(draft(), ctx);
    const workout = routineToStartedWorkout(routine, ctx);
    expect(() => workoutToRoutine(workout, ctx)).toThrow('finished');
    const finished: WorkoutShape = {
      ...workout,
      status: 'finished',
      finishedAt: '2026-12-12T10:00:00.000Z',
    };
    const saved = workoutToRoutine(finished, ctx, 'Copy of leg day');
    expect(saved.id).not.toBe(routine.id);
    expect(saved.title).toBe('Copy of leg day');
    expect(saved.exercises).toHaveLength(2);
    expect(saved.exercises[1]?.sets[0]?.durationSeconds).toBe(60);
    expect(saved.notes).toBe('Heavy');
    expect(saved.exercises[1]?.notes).toBe('Brace');
  });
});

describe('routine list', () => {
  it('excludes tombstones, sorts newest edited first and summarizes', () => {
    const first = draftToRoutine(draft(), context());
    const second = {
      ...draftToRoutine({ ...draft(), title: 'Second' }, context()),
      updatedAt: '2026-12-12T11:00:00.000Z',
    };
    const deleted = { ...first, id: 'deleted', deletedAt: NOW };
    expect(
      listRoutines([first, deleted, second]).map((routine) => routine.title),
    ).toEqual(['Second', 'Leg day']);
    expect(
      summarizeRoutine(first, { [SQUAT]: 'Squat', [PLANK]: 'Plank' }),
    ).toEqual({
      id: first.id,
      title: 'Leg day',
      exerciseCount: 2,
      setCount: 3,
      exerciseNames: ['Squat', 'Plank'],
    });
  });
});
