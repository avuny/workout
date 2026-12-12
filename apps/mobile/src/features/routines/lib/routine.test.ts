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
import { createInMemoryRoutineRepository } from './repository';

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
    // Plank is tombstoned, not vanished, so sync sees the deletion.
    expect(updated.exercises.filter((e) => e.deletedAt === null)).toHaveLength(
      1,
    );
    expect(updated.exercises.filter((e) => e.deletedAt !== null)).toHaveLength(
      1,
    );
    expect(updated.exercises[0]?.sets[0]?.weightKg).toBe(110);
    // Set identity is retained by position: no delete+create churn.
    expect(updated.exercises[0]?.id).toBe(routine.exercises[0]?.id);
    expect(
      updated.exercises[0]?.sets
        .filter((set) => set.deletedAt === null)
        .map((set) => set.id),
    ).toEqual(routine.exercises[0]?.sets.map((set) => set.id));
    expect(routineToDraft(updated).exercises[0]?.sets).toHaveLength(2);
  });

  it('rejects editing a tombstoned routine', () => {
    const ctx = context();
    const routine = draftToRoutine(draft(), ctx);
    const deleted = { ...routine, deletedAt: ctx.now };
    expect(() => draftToRoutine(draft(), ctx, deleted)).toThrow('deleted');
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
      exercises: workout.exercises.map((exercise) => ({
        ...exercise,
        sets: exercise.sets.map((set) => ({
          ...set,
          completedAt: '2026-12-12T09:30:00.000Z',
        })),
      })),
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
      listRoutines([first, deleted, second], null).map(
        (routine) => routine.title,
      ),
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

describe('agent-020 draft-review findings', () => {
  it('scopes list by owner, guest-local included', () => {
    const mine = draftToRoutine(draft(), { ...context(), ownerUserId: 'u1' });
    const theirs = draftToRoutine(draft(), {
      ...context(),
      ownerUserId: 'u2',
    });
    const guest = draftToRoutine(draft(), context());
    expect(listRoutines([mine, theirs, guest], 'u1')).toEqual([mine]);
    expect(listRoutines([mine, theirs, guest], null)).toEqual([guest]);
  });

  it('never resurrects tombstoned children into copies', () => {
    const routine = draftToRoutine(draft(), context());
    const withTombstones = {
      ...routine,
      exercises: routine.exercises.map((exercise, index) =>
        index === 1
          ? { ...exercise, deletedAt: NOW }
          : {
              ...exercise,
              sets: exercise.sets.map((set, setIndex) =>
                setIndex === 1 ? { ...set, deletedAt: NOW } : set,
              ),
            },
      ),
    };
    expect(routineToDraft(withTombstones).exercises).toHaveLength(1);
    expect(routineToDraft(withTombstones).exercises[0]?.sets).toHaveLength(1);
    const workout = routineToStartedWorkout(withTombstones, context());
    expect(workout.exercises).toHaveLength(1);
    expect(workout.exercises[0]?.sets).toHaveLength(1);
    expect(summarizeRoutine(withTombstones, {})).toMatchObject({
      exerciseCount: 1,
      setCount: 1,
    });
  });

  it('keeps child identity on edit and tombstones removed children', () => {
    const routine = draftToRoutine(draft(), context());
    const edited = routineToDraft(routine);
    edited.exercises = edited.exercises.slice(0, 1);
    edited.exercises[0]!.sets = edited.exercises[0]!.sets.slice(0, 1);
    const saved = draftToRoutine(edited, context(), routine);
    const live = saved.exercises.filter((e) => e.deletedAt === null);
    expect(live).toHaveLength(1);
    expect(live[0]?.id).toBe(routine.exercises[0]?.id);
    expect(live[0]?.createdAt).toBe(routine.exercises[0]?.createdAt);
    expect(live[0]?.sets[0]?.id).toBe(routine.exercises[0]?.sets[0]?.id);
    const removed = saved.exercises.filter((e) => e.deletedAt !== null);
    expect(removed.map((e) => e.id)).toEqual([routine.exercises[1]?.id]);
    expect(live[0]?.sets.filter((set) => set.deletedAt !== null)).toHaveLength(
      1,
    );
  });

  it('guards update/save against wrong source, owner and tombstones', () => {
    const ctx = context();
    const routine = draftToRoutine(draft(), ctx);
    const workout = routineToStartedWorkout(routine, ctx);
    const finished: WorkoutShape = {
      ...workout,
      status: 'finished',
      finishedAt: NOW,
      exercises: workout.exercises.map((exercise) => ({
        ...exercise,
        sets: exercise.sets.map((set) => ({ ...set, completedAt: NOW })),
      })),
    };
    expect(() =>
      updateRoutineFromWorkout(
        routine,
        { ...finished, sourceRoutineId: 'other' },
        true,
        ctx,
      ),
    ).toThrow('started from this routine');
    expect(() =>
      updateRoutineFromWorkout(
        routine,
        { ...finished, ownerUserId: 'u2' },
        true,
        ctx,
      ),
    ).toThrow('owner');
    expect(() =>
      updateRoutineFromWorkout(
        { ...routine, deletedAt: NOW },
        finished,
        true,
        ctx,
      ),
    ).toThrow('deleted');
    expect(() =>
      workoutToRoutine({ ...finished, deletedAt: NOW }, ctx),
    ).toThrow('deleted');
    expect(() =>
      workoutToRoutine(finished, { ...ctx, ownerUserId: 'u2' }),
    ).toThrow('owner');
    // Incomplete sets never become targets on save-as-routine.
    const partial: WorkoutShape = {
      ...finished,
      exercises: finished.exercises.map((exercise) => ({
        ...exercise,
        sets: exercise.sets.map((set, index) =>
          index === 0 ? set : { ...set, completedAt: null },
        ),
      })),
    };
    expect(workoutToRoutine(partial, ctx).exercises[0]?.sets).toHaveLength(1);
  });

  it('normalises start input and rejects non-finite measurements', () => {
    const routine = draftToRoutine(draft(), context());
    const withEmpty = {
      ...routine,
      exercises: routine.exercises.map((exercise) => ({
        ...exercise,
        sets: [
          ...exercise.sets,
          {
            ...exercise.sets[0]!,
            id: 'empty-set',
            position: 99,
            weightKg: null,
            reps: null,
            durationSeconds: null,
            distanceMeters: null,
          },
        ],
      })),
    };
    const input = routineToStartWorkoutInput(withEmpty);
    expect(input.exercises[0]?.sets).toHaveLength(2);
    expect(input.exercises[0]).not.toHaveProperty('id');
    const bad = draft();
    bad.exercises[0]!.sets[0]!.weightKg = Number.POSITIVE_INFINITY;
    expect(validateRoutineDraft(bad, TYPES).map((e) => e.path)).toContain(
      'exercises.0.sets.0.weightKg',
    );
  });
});

describe('in-memory repository parity with SQLite', () => {
  it('rejects resurrecting a dropped exercise or set', async () => {
    const repo = createInMemoryRoutineRepository();
    const routine = draftToRoutine(draft(), context());
    await repo.save(routine);
    // Trimmed edit: second exercise dropped, one set dropped.
    const trimmed = structuredClone(routine);
    trimmed.exercises = trimmed.exercises.slice(0, 1);
    trimmed.exercises[0]!.sets = trimmed.exercises[0]!.sets.slice(0, 1);
    trimmed.updatedAt = '2026-12-12T10:00:00.000Z';
    await repo.save(trimmed);
    const stored = await repo.get(null, routine.id);
    expect(
      stored?.exercises.find((e) => e.id === routine.exercises[1]!.id)
        ?.deletedAt,
    ).not.toBeNull();
    // Re-saving the original aggregate must not bring them back.
    await expect(
      repo.save({ ...routine, updatedAt: trimmed.updatedAt }),
    ).rejects.toThrow('saved back to life');
    const setOnly = structuredClone(trimmed);
    setOnly.exercises[0]!.sets = routine.exercises[0]!.sets;
    await expect(repo.save(setOnly)).rejects.toThrow('deleted routine set');
  });

  it('rejects child ids belonging to another routine', async () => {
    const repo = createInMemoryRoutineRepository();
    const mine = draftToRoutine(draft(), context());
    const other = draftToRoutine({ ...draft(), title: 'Other' }, context());
    other.id = 'other-routine';
    for (const exercise of other.exercises) {
      exercise.id = `other-${exercise.id}`;
      exercise.routineId = other.id;
      for (const set of exercise.sets) {
        set.id = `other-${set.id}`;
        set.routineExerciseId = exercise.id;
      }
    }
    await repo.save(mine);
    await repo.save(other);
    const stolen = structuredClone(other);
    stolen.exercises[0]!.id = mine.exercises[0]!.id;
    await expect(repo.save(stolen)).rejects.toThrow('another routine');
  });
  it('rejects a live set under a tombstoned exercise', async () => {
    const repo = createInMemoryRoutineRepository();
    const routine = draftToRoutine(draft(), context());
    const bad = structuredClone(routine);
    bad.exercises[0]!.deletedAt = NOW;
    await expect(repo.save(bad)).rejects.toThrow(
      'cannot hold a live routine set',
    );
    const badRoutine = structuredClone(routine);
    badRoutine.deletedAt = NOW;
    await expect(repo.save(badRoutine)).rejects.toThrow(
      'cannot hold a live routine exercise',
    );
  });
});
