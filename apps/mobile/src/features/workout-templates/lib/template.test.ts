import { describe, expect, it } from 'vitest';
import type {
  ExerciseType,
  WorkoutTemplateDraft,
  WorkoutShape,
} from '../types';
import {
  canCreateWorkoutTemplate,
  draftToWorkoutTemplate,
  isWorkoutTemplateDraftDirty,
  listWorkoutTemplates,
  moveItem,
  normalizeWorkoutTemplateDraft,
  workoutTemplateToDraft,
  workoutTemplateToStartedWorkout,
  workoutTemplateToStartWorkoutInput,
  summarizeWorkoutTemplate,
  updateWorkoutTemplateFromWorkout,
  validateWorkoutTemplateDraft,
  workoutToWorkoutTemplate,
  type WorkoutTemplateWriteContext,
} from './template';
import { createInMemoryWorkoutTemplateRepository } from './repository';

const SQUAT = '11111111-1111-4111-8111-111111111111';
const PLANK = '22222222-2222-4222-8222-222222222222';
const TYPES: Record<string, ExerciseType> = {
  [SQUAT]: 'weight-reps',
  [PLANK]: 'duration',
};
const NOW = '2026-12-12T09:00:00.000Z';

function context(): WorkoutTemplateWriteContext {
  let next = 0;
  return {
    newId: () => `00000000-0000-4000-8000-${String(++next).padStart(12, '0')}`,
    now: NOW,
    ownerUserId: null,
  };
}

function draft(): WorkoutTemplateDraft {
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

describe('template draft', () => {
  it('normalizes text and drops all-null target sets', () => {
    const normalized = normalizeWorkoutTemplateDraft(draft());
    expect(normalized.title).toBe('Leg day');
    expect(normalized.notes).toBe('Heavy');
    expect(normalized.exercises[0]?.sets).toHaveLength(2);
  });

  it('validates title, exercises, rest and target fields by exercise type', () => {
    expect(validateWorkoutTemplateDraft(draft(), TYPES)).toEqual([]);
    const bad: WorkoutTemplateDraft = {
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
    const paths = validateWorkoutTemplateDraft(bad, TYPES).map(
      (error) => error.path,
    );
    expect(paths).toContain('title');
    expect(paths).toContain('exercises.0.restSeconds');
    expect(paths).toContain('exercises.0.sets.0.weightKg');
    expect(paths).toContain('exercises.0.sets.0.reps');
    expect(paths).toContain('exercises.0.sets.0.durationSeconds');
    expect(paths).toContain('exercises.1.exerciseId');
    expect(
      validateWorkoutTemplateDraft(
        { title: 'x', notes: null, exercises: [] },
        TYPES,
      ).map((error) => error.path),
    ).toContain('exercises');
  });

  it('detects unsaved changes against the normalized original', () => {
    const original = draft();
    expect(isWorkoutTemplateDraftDirty(original, draft())).toBe(false);
    const edited = draft();
    edited.title = 'Leg day B';
    expect(isWorkoutTemplateDraftDirty(original, edited)).toBe(true);
  });

  it('reorders without mutating the input', () => {
    const items = ['a', 'b', 'c'];
    expect(moveItem(items, 0, 2)).toEqual(['b', 'c', 'a']);
    expect(items).toEqual(['a', 'b', 'c']);
    expect(moveItem(items, 5, 0)).toEqual(items);
    // Non-integer indices are no-ops, never splice coercion: NaN would
    // silently move the first item, 0.5 would truncate to index 0.
    expect(moveItem(items, Number.NaN, 2)).toEqual(items);
    expect(moveItem(items, 0, Number.NaN)).toEqual(items);
    expect(moveItem(items, 0.5, 2)).toEqual(items);
    expect(moveItem(items, 0, Number.POSITIVE_INFINITY)).toEqual(items);
  });

  it('re-saving an unchanged draft stamps no phantom edits', () => {
    const existing = draftToWorkoutTemplate(draft(), context());
    const later = { ...context(), now: '2026-12-12T11:00:00.000Z' };
    const resaved = draftToWorkoutTemplate(
      workoutTemplateToDraft(existing),
      later,
      existing,
    );
    expect(resaved.updatedAt).toBe(existing.updatedAt);
    expect(resaved.exercises.map((e) => e.updatedAt)).toEqual(
      existing.exercises.map((e) => e.updatedAt),
    );
    expect(
      resaved.exercises.flatMap((e) => e.sets.map((set) => set.updatedAt)),
    ).toEqual(
      existing.exercises.flatMap((e) => e.sets.map((set) => set.updatedAt)),
    );
    // A real change stamps only the changed set, its exercise and the
    // template; untouched siblings keep their sync timestamps.
    const edited = workoutTemplateToDraft(existing);
    const firstSet = edited.exercises[0]?.sets[0];
    if (firstSet) firstSet.reps = 6;
    const changed = draftToWorkoutTemplate(edited, later, existing);
    expect(changed.updatedAt).toBe(later.now);
    expect(changed.exercises[0]?.updatedAt).toBe(later.now);
    expect(changed.exercises[0]?.sets[0]?.updatedAt).toBe(later.now);
    expect(changed.exercises[0]?.sets[1]?.updatedAt).toBe(NOW);
    expect(changed.exercises[1]?.updatedAt).toBe(NOW);
  });

  it('rejects a draft repeating a child id instead of duplicating rows', () => {
    const existing = draftToWorkoutTemplate(draft(), context());
    const duplicatedExercise = workoutTemplateToDraft(existing);
    const firstExercise = duplicatedExercise.exercises[0];
    if (firstExercise) duplicatedExercise.exercises.push({ ...firstExercise });
    expect(() =>
      draftToWorkoutTemplate(duplicatedExercise, context(), existing),
    ).toThrow(/duplicate/i);

    const duplicatedSet = workoutTemplateToDraft(existing);
    const firstSet = duplicatedSet.exercises[0]?.sets[0];
    const otherExercise = duplicatedSet.exercises[1];
    if (firstSet && otherExercise) otherExercise.sets.push({ ...firstSet });
    expect(() =>
      draftToWorkoutTemplate(duplicatedSet, context(), existing),
    ).toThrow(/duplicate/i);
  });
});

describe('entitlement limit', () => {
  it('does not block when no limit is supplied yet', () => {
    expect(canCreateWorkoutTemplate(99, undefined)).toEqual({
      allowed: true,
      limit: null,
      count: 99,
    });
    expect(canCreateWorkoutTemplate(99, {})).toEqual({
      allowed: true,
      limit: null,
      count: 99,
    });
    // Slice 7 (#15): null limit from entitlements = unlimited.
    expect(canCreateWorkoutTemplate(99, { 'max-templates': null })).toEqual({
      allowed: true,
      limit: null,
      count: 99,
    });
  });

  it('blocks only new creation beyond a supplied max-templates limit', () => {
    expect(canCreateWorkoutTemplate(2, { 'max-templates': 3 }).allowed).toBe(
      true,
    );
    expect(canCreateWorkoutTemplate(3, { 'max-templates': 3 }).allowed).toBe(
      false,
    );
  });
});

describe('template acceptance flow (pure logic)', () => {
  it('create, start, edit workout, template unchanged, decline, then accept', () => {
    const ctx = context();
    const template = draftToWorkoutTemplate(draft(), ctx);
    expect(template.title).toBe('Leg day');
    expect(template.exercises.map((exercise) => exercise.position)).toEqual([
      0, 1,
    ]);
    expect(template.exercises[0]?.sets.map((set) => set.position)).toEqual([
      0, 1,
    ]);

    const workout = workoutTemplateToStartedWorkout(template, ctx);
    expect(workout.status).toBe('active');
    expect(workout.sourceTemplateId).toBe(template.id);
    // Lossless notes: template and per-exercise notes copy to the workout.
    expect(workout.notes).toBe('Heavy');
    expect(workout.exercises[1]?.notes).toBe('Brace');
    expect(workoutTemplateToStartWorkoutInput(template, null)).toMatchObject({
      sourceTemplateId: template.id,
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
    expect(workout.exercises[0]?.id).not.toBe(template.exercises[0]?.id);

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

    // Template unchanged by workout edits, and decline writes nothing.
    expect(template.exercises).toHaveLength(2);
    expect(template.exercises[0]?.sets[0]?.weightKg).toBe(100);
    expect(
      updateWorkoutTemplateFromWorkout(template, finished, false, ctx),
    ).toBe(template);

    // Accept: template reflects the finished workout, identity kept.
    const updated = updateWorkoutTemplateFromWorkout(
      template,
      finished,
      true,
      ctx,
    );
    expect(updated.id).toBe(template.id);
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
    expect(updated.exercises[0]?.id).toBe(template.exercises[0]?.id);
    expect(
      updated.exercises[0]?.sets
        .filter((set) => set.deletedAt === null)
        .map((set) => set.id),
    ).toEqual(template.exercises[0]?.sets.map((set) => set.id));
    expect(workoutTemplateToDraft(updated).exercises[0]?.sets).toHaveLength(2);
  });

  it('rejects editing a tombstoned template', () => {
    const ctx = context();
    const template = draftToWorkoutTemplate(draft(), ctx);
    const deleted = { ...template, deletedAt: ctx.now };
    expect(() => draftToWorkoutTemplate(draft(), ctx, deleted)).toThrow(
      'deleted',
    );
  });

  it('saves a finished workout as a new template and rejects an active one', () => {
    const ctx = context();
    const template = draftToWorkoutTemplate(draft(), ctx);
    const workout = workoutTemplateToStartedWorkout(template, ctx);
    expect(() =>
      workoutToWorkoutTemplate(workout, ctx, undefined, 'Workout template'),
    ).toThrow('finished');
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
    const saved = workoutToWorkoutTemplate(
      finished,
      ctx,
      'Copy of leg day',
      'Workout template',
    );
    expect(saved.id).not.toBe(template.id);
    expect(saved.title).toBe('Copy of leg day');
    // No title and an empty workout title take the caller-supplied
    // catalogue default, never a hardcoded string (#131).
    expect(
      workoutToWorkoutTemplate(
        { ...finished, title: '' },
        ctx,
        undefined,
        'Generated title',
      ).title,
    ).toBe('Generated title');
    expect(saved.exercises).toHaveLength(2);
    expect(saved.exercises[1]?.sets[0]?.durationSeconds).toBe(60);
    expect(saved.notes).toBe('Heavy');
    expect(saved.exercises[1]?.notes).toBe('Brace');
  });
});

describe('template list', () => {
  it('excludes tombstones, sorts newest edited first and summarizes', () => {
    const first = draftToWorkoutTemplate(draft(), context());
    const second = {
      ...draftToWorkoutTemplate({ ...draft(), title: 'Second' }, context()),
      updatedAt: '2026-12-12T11:00:00.000Z',
    };
    const deleted = { ...first, id: 'deleted', deletedAt: NOW };
    expect(
      listWorkoutTemplates([first, deleted, second], null).map(
        (template) => template.title,
      ),
    ).toEqual(['Second', 'Leg day']);
    expect(
      summarizeWorkoutTemplate(
        first,
        { [SQUAT]: 'Squat', [PLANK]: 'Plank' },
        'Exercise',
        'Workout template',
      ),
    ).toEqual({
      id: first.id,
      title: 'Leg day',
      isExample: false,
      exerciseCount: 2,
      setCount: 3,
      exerciseNames: ['Squat', 'Plank'],
    });
  });
});

describe('render-time default title (#214)', () => {
  it('renders a pre-existing stable stored default in the active locale, unrewritten', () => {
    const stored = draftToWorkoutTemplate(
      { ...draft(), title: 'Workout template' },
      context(),
    );
    const summary = summarizeWorkoutTemplate(stored, {}, 'تمرين', 'قالب تمرين');
    expect(summary.title).toBe('قالب تمرين');
    expect(stored.title).toBe('Workout template');
  });

  it('never substitutes a user-chosen title', () => {
    const mine = draftToWorkoutTemplate(draft(), context());
    expect(
      summarizeWorkoutTemplate(mine, {}, 'تمرين', 'قالب تمرين').title,
    ).toBe('Leg day');
  });
});

describe('agent-020 draft-review findings', () => {
  it('scopes list by owner, guest-local included', () => {
    const mine = draftToWorkoutTemplate(draft(), {
      ...context(),
      ownerUserId: 'u1',
    });
    const theirs = draftToWorkoutTemplate(draft(), {
      ...context(),
      ownerUserId: 'u2',
    });
    const guest = draftToWorkoutTemplate(draft(), context());
    expect(listWorkoutTemplates([mine, theirs, guest], 'u1')).toEqual([mine]);
    expect(listWorkoutTemplates([mine, theirs, guest], null)).toEqual([guest]);
  });

  it('never resurrects tombstoned children into copies', () => {
    const template = draftToWorkoutTemplate(draft(), context());
    const withTombstones = {
      ...template,
      exercises: template.exercises.map((exercise, index) =>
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
    expect(workoutTemplateToDraft(withTombstones).exercises).toHaveLength(1);
    expect(
      workoutTemplateToDraft(withTombstones).exercises[0]?.sets,
    ).toHaveLength(1);
    const workout = workoutTemplateToStartedWorkout(withTombstones, context());
    expect(workout.exercises).toHaveLength(1);
    expect(workout.exercises[0]?.sets).toHaveLength(1);
    expect(
      summarizeWorkoutTemplate(
        withTombstones,
        {},
        'Missing exercise',
        'Workout template',
      ),
    ).toMatchObject({
      exerciseCount: 1,
      setCount: 1,
      // Missing name takes the caller-supplied catalogue fallback,
      // never a hardcoded string (#131).
      exerciseNames: ['Missing exercise'],
    });
  });

  it('keeps child identity on edit and tombstones removed children', () => {
    const template = draftToWorkoutTemplate(draft(), context());
    const edited = workoutTemplateToDraft(template);
    edited.exercises = edited.exercises.slice(0, 1);
    edited.exercises[0]!.sets = edited.exercises[0]!.sets.slice(0, 1);
    const saved = draftToWorkoutTemplate(edited, context(), template);
    const live = saved.exercises.filter((e) => e.deletedAt === null);
    expect(live).toHaveLength(1);
    expect(live[0]?.id).toBe(template.exercises[0]?.id);
    expect(live[0]?.createdAt).toBe(template.exercises[0]?.createdAt);
    expect(live[0]?.sets[0]?.id).toBe(template.exercises[0]?.sets[0]?.id);
    const removed = saved.exercises.filter((e) => e.deletedAt !== null);
    expect(removed.map((e) => e.id)).toEqual([template.exercises[1]?.id]);
    expect(live[0]?.sets.filter((set) => set.deletedAt !== null)).toHaveLength(
      1,
    );
  });

  it('guards update/save against wrong source, owner and tombstones', () => {
    const ctx = context();
    const template = draftToWorkoutTemplate(draft(), ctx);
    const workout = workoutTemplateToStartedWorkout(template, ctx);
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
      updateWorkoutTemplateFromWorkout(
        template,
        { ...finished, sourceTemplateId: 'other' },
        true,
        ctx,
      ),
    ).toThrow('started from this template');
    expect(() =>
      updateWorkoutTemplateFromWorkout(
        template,
        { ...finished, ownerUserId: 'u2' },
        true,
        ctx,
      ),
    ).toThrow('owner');
    expect(() =>
      updateWorkoutTemplateFromWorkout(
        { ...template, deletedAt: NOW },
        finished,
        true,
        ctx,
      ),
    ).toThrow('deleted');
    expect(() =>
      workoutToWorkoutTemplate(
        { ...finished, deletedAt: NOW },
        ctx,
        undefined,
        'Workout template',
      ),
    ).toThrow('deleted');
    expect(() =>
      workoutToWorkoutTemplate(
        finished,
        { ...ctx, ownerUserId: 'u2' },
        undefined,
        'Workout template',
      ),
    ).toThrow('owner');
    // A workout with no live exercises can neither update nor become a
    // template: the exercises-required rule holds on every write path.
    const emptied = { ...finished, exercises: [] };
    expect(() =>
      updateWorkoutTemplateFromWorkout(template, emptied, true, ctx),
    ).toThrow('at least one exercise');
    expect(() =>
      workoutToWorkoutTemplate(emptied, ctx, undefined, 'Workout template'),
    ).toThrow('at least one exercise');
    // Editing an existing template is owner-only too: the repository
    // save check compares template vs stored owner, so the draft
    // builder must reject a foreign editor before that.
    const owned = { ...template, ownerUserId: 'u1' };
    expect(() => draftToWorkoutTemplate(draft(), ctx, owned)).toThrow('owner');
    expect(
      draftToWorkoutTemplate(draft(), { ...ctx, ownerUserId: 'u1' }, owned)
        .ownerUserId,
    ).toBe('u1');
    // Both start paths are owner-only: the start-workout input builder
    // must not bypass the guard in workoutTemplateToStartedWorkout.
    expect(() => workoutTemplateToStartWorkoutInput(owned, null)).toThrow(
      'owner',
    );
    expect(
      workoutTemplateToStartWorkoutInput(owned, 'u1').sourceTemplateId,
    ).toBe(owned.id);
    // Incomplete sets never become targets on save-as-template.
    const partial: WorkoutShape = {
      ...finished,
      exercises: finished.exercises.map((exercise) => ({
        ...exercise,
        sets: exercise.sets.map((set, index) =>
          index === 0 ? set : { ...set, completedAt: null },
        ),
      })),
    };
    expect(
      workoutToWorkoutTemplate(partial, ctx, undefined, 'Workout template')
        .exercises[0]?.sets,
    ).toHaveLength(1);
  });

  it('normalises start input and rejects non-finite measurements', () => {
    const template = draftToWorkoutTemplate(draft(), context());
    const withEmpty = {
      ...template,
      exercises: template.exercises.map((exercise) => ({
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
    const input = workoutTemplateToStartWorkoutInput(withEmpty, null);
    expect(input.exercises[0]?.sets).toHaveLength(2);
    expect(input.exercises[0]).not.toHaveProperty('id');
    const bad = draft();
    bad.exercises[0]!.sets[0]!.weightKg = Number.POSITIVE_INFINITY;
    expect(
      validateWorkoutTemplateDraft(bad, TYPES).map((e) => e.path),
    ).toContain('exercises.0.sets.0.weightKg');
  });
});

describe('in-memory repository parity with SQLite', () => {
  it('rejects resurrecting a dropped exercise or set', async () => {
    const repo = createInMemoryWorkoutTemplateRepository();
    const template = draftToWorkoutTemplate(draft(), context());
    await repo.save(template);
    // Trimmed edit: second exercise dropped, one set dropped.
    const trimmed = structuredClone(template);
    trimmed.exercises = trimmed.exercises.slice(0, 1);
    trimmed.exercises[0]!.sets = trimmed.exercises[0]!.sets.slice(0, 1);
    trimmed.updatedAt = '2026-12-12T10:00:00.000Z';
    await repo.save(trimmed);
    const stored = await repo.get(null, template.id);
    expect(
      stored?.exercises.find((e) => e.id === template.exercises[1]!.id)
        ?.deletedAt,
    ).not.toBeNull();
    // Re-saving the original aggregate must not bring them back.
    await expect(
      repo.save({ ...template, updatedAt: trimmed.updatedAt }),
    ).rejects.toThrow('saved back to life');
    const setOnly = structuredClone(trimmed);
    setOnly.exercises[0]!.sets = template.exercises[0]!.sets;
    await expect(repo.save(setOnly)).rejects.toThrow('deleted template set');
  });

  it('rejects child ids belonging to another template', async () => {
    const repo = createInMemoryWorkoutTemplateRepository();
    const mine = draftToWorkoutTemplate(draft(), context());
    const other = draftToWorkoutTemplate(
      { ...draft(), title: 'Other' },
      context(),
    );
    other.id = 'other-template';
    for (const exercise of other.exercises) {
      exercise.id = `other-${exercise.id}`;
      exercise.templateId = other.id;
      for (const set of exercise.sets) {
        set.id = `other-${set.id}`;
        set.templateExerciseId = exercise.id;
      }
    }
    await repo.save(mine);
    await repo.save(other);
    const stolen = structuredClone(other);
    stolen.exercises[0]!.id = mine.exercises[0]!.id;
    await expect(repo.save(stolen)).rejects.toThrow('another template');
  });
  it('rejects a live set under a tombstoned exercise', async () => {
    const repo = createInMemoryWorkoutTemplateRepository();
    const template = draftToWorkoutTemplate(draft(), context());
    const bad = structuredClone(template);
    bad.exercises[0]!.deletedAt = NOW;
    await expect(repo.save(bad)).rejects.toThrow(
      'cannot hold a live template set',
    );
    const badWorkoutTemplate = structuredClone(template);
    badWorkoutTemplate.deletedAt = NOW;
    await expect(repo.save(badWorkoutTemplate)).rejects.toThrow(
      'cannot hold a live template exercise',
    );
  });

  it('keeps earlier child tombstone timestamps on re-save and remove', async () => {
    // Agent-020 minor note on PR #22 at `0075604`: the SQLite store
    // pins earlier-tombstoned children keeping both timestamps on
    // remove; the in-memory branch had no matching assertion. The
    // repository interface hides a tombstoned template (`get`/`list`
    // return nothing, parity with SQLite), so pin the same rule
    // where it is observable in-memory: the child-diff on re-save.
    const repo = createInMemoryWorkoutTemplateRepository();
    const template = draftToWorkoutTemplate(draft(), context());
    await repo.save(template);
    const droppedAt = '2026-12-12T10:00:00.000Z';
    const trimmed = structuredClone(template);
    trimmed.exercises = trimmed.exercises.slice(0, 1);
    trimmed.exercises[0]!.sets = trimmed.exercises[0]!.sets.slice(0, 1);
    trimmed.updatedAt = droppedAt;
    await repo.save(trimmed);
    // Re-saving the trimmed aggregate later must not re-stamp the
    // children tombstoned at `droppedAt`, or per-record sync sees a
    // newer child deletion than the one that actually happened.
    await repo.save({ ...trimmed, updatedAt: '2026-12-12T11:00:00.000Z' });
    const stored = await repo.get(null, template.id);
    const droppedExercise = stored?.exercises.find(
      (e) => e.id === template.exercises[1]!.id,
    );
    expect(droppedExercise?.deletedAt).toBe(droppedAt);
    expect(droppedExercise?.updatedAt).toBe(droppedAt);
    expect(droppedExercise?.sets[0]?.deletedAt).toBe(droppedAt);
    expect(droppedExercise?.sets[0]?.updatedAt).toBe(droppedAt);
    const droppedSet = stored?.exercises[0]?.sets.find(
      (set) => set.id === template.exercises[0]!.sets[1]!.id,
    );
    expect(droppedSet?.deletedAt).toBe(droppedAt);
    expect(droppedSet?.updatedAt).toBe(droppedAt);
    // Remove then hides the aggregate and stays idempotent.
    await repo.remove(null, template.id, '2026-12-12T11:30:00.000Z');
    expect(await repo.get(null, template.id)).toBeNull();
    expect(await repo.count(null)).toBe(0);
    await repo.remove(null, template.id, '2026-12-12T12:00:00.000Z');
    expect(await repo.get(null, template.id)).toBeNull();
    expect(await repo.count(null)).toBe(0);
  });
});

describe('example templates (Quick start, Example Templates)', () => {
  it('start for any owner, list for everyone, never update or save', async () => {
    const example = {
      ...draftToWorkoutTemplate(draft(), context()),
      isExample: true,
    };
    const ctx = { ...context(), ownerUserId: 'u1' };
    const workout = workoutTemplateToStartedWorkout(example, ctx);
    expect(workout.sourceTemplateId).toBe(example.id);
    expect(workout.ownerUserId).toBe('u1');
    expect(listWorkoutTemplates([example], 'u1')).toHaveLength(1);
    expect(
      workoutTemplateToStartWorkoutInput(example, 'u1').sourceTemplateId,
    ).toBe(example.id);
    expect(
      summarizeWorkoutTemplate(example, {}, 'Exercise', 'Workout template')
        .isExample,
    ).toBe(true);
    const finished = { ...workout, status: 'finished' as const };
    expect(() =>
      updateWorkoutTemplateFromWorkout(example, finished, true, ctx),
    ).toThrow('read-only');
    // Save-as-template from an example-started workout makes a mine copy.
    const mine = workoutToWorkoutTemplate(
      finished,
      ctx,
      undefined,
      'Workout template',
    );
    expect(mine.isExample).toBe(false);
    expect(mine.ownerUserId).toBe('u1');
    const repo = createInMemoryWorkoutTemplateRepository([example]);
    expect(await repo.list('u1')).toHaveLength(1);
    expect(await repo.count('u1')).toBe(0);
    await expect(repo.save(example)).rejects.toThrow('read-only');
    // Parity with SQLite (agent-020 review of PR #22 at `4e7d61e`):
    // flipping isExample off must not let a guest save overwrite the
    // seeded example row.
    await expect(
      repo.save({ ...example, isExample: false, title: 'Hijacked' }),
    ).rejects.toThrow('read-only');
    expect((await repo.get(null, example.id))?.title).toBe(example.title);
    expect((await repo.get(null, example.id))?.isExample).toBe(true);
    await repo.remove(null, example.id, NOW);
    expect(await repo.get('u1', example.id)).not.toBeNull();
  });
});
