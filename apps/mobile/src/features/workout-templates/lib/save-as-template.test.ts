import { describe, expect, it } from 'vitest';
import type { WorkoutShape, WorkoutTemplate } from '../types';
import { createInMemoryWorkoutTemplateRepository } from './repository';
import {
  createSaveWorkoutAsTemplateAction,
  saveWorkoutAsTemplate,
} from './save-as-template';
import {
  draftToWorkoutTemplate,
  workoutTemplateToStartedWorkout,
} from './template';

const SQUAT = '11111111-1111-4111-8111-111111111111';
const NOW = '2026-12-13T20:00:00.000Z';

let nextId = 200;
function ids() {
  return () => `00000000-0000-4000-8000-${String(++nextId).padStart(12, '0')}`;
}

function template(isExample = false): WorkoutTemplate {
  const created = draftToWorkoutTemplate(
    {
      title: 'Leg day',
      notes: null,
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
      ],
    },
    { newId: ids(), now: NOW, ownerUserId: 'user-a' },
  );
  return { ...created, isExample };
}

function finished(from: WorkoutTemplate): WorkoutShape {
  const workout = workoutTemplateToStartedWorkout(from, {
    newId: ids(),
    now: NOW,
    ownerUserId: 'user-a',
  });
  return {
    ...workout,
    status: 'finished',
    finishedAt: NOW,
    exercises: workout.exercises.map((exercise) => ({
      ...exercise,
      sets: exercise.sets.map((set) => ({ ...set, completedAt: NOW })),
    })),
  };
}

describe('save workout as template (spec R2, one tap)', () => {
  it('persists a new My Template, including from an example-started workout', async () => {
    const example = template(true);
    const repository = createInMemoryWorkoutTemplateRepository([example]);
    const result = await saveWorkoutAsTemplate({
      workout: finished(example),
      repository,
      ownerUserId: 'user-a',
      defaultTitle: 'Workout template',
      newId: ids(),
      now: NOW,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.template.isExample).toBe(false);
    expect(result.template.id).not.toBe(example.id);
    expect(await repository.count('user-a')).toBe(1);
    expect((await repository.get('user-a', example.id))?.isExample).toBe(true);
  });

  it('refuses with coded errors and writes nothing', async () => {
    const mine = template();
    const workout = finished(mine);
    const repository = createInMemoryWorkoutTemplateRepository([mine]);
    const base = {
      repository,
      ownerUserId: 'user-a',
      defaultTitle: 'Workout template',
      newId: ids(),
      now: NOW,
    };
    expect(
      await saveWorkoutAsTemplate({
        ...base,
        workout: { ...workout, status: 'active' },
      }),
    ).toEqual({ ok: false, errors: ['workout-not-finished'] });
    expect(
      await saveWorkoutAsTemplate({
        ...base,
        workout: { ...workout, deletedAt: NOW },
      }),
    ).toEqual({ ok: false, errors: ['workout-deleted'] });
    expect(
      await saveWorkoutAsTemplate({ ...base, workout, ownerUserId: 'user-b' }),
    ).toEqual({ ok: false, errors: ['owner-mismatch'] });
    expect(
      await saveWorkoutAsTemplate({
        ...base,
        workout: { ...workout, exercises: [] },
      }),
    ).toEqual({ ok: false, errors: ['exercises-required'] });
    expect(await repository.count('user-a')).toBe(1);
  });

  it('enforces max-templates through entitlements, examples uncounted', async () => {
    const example = template(true);
    const repository = createInMemoryWorkoutTemplateRepository([example]);
    const blocked = await saveWorkoutAsTemplate({
      workout: finished(example),
      repository,
      ownerUserId: 'user-a',
      defaultTitle: 'Workout template',
      limits: { 'max-templates': 0 },
      newId: ids(),
      now: NOW,
    });
    expect(blocked).toEqual({ ok: false, errors: ['template-limit'] });
    const allowed = await saveWorkoutAsTemplate({
      workout: finished(example),
      repository,
      ownerUserId: 'user-a',
      defaultTitle: 'Workout template',
      limits: { 'max-templates': 1 },
      newId: ids(),
      now: NOW,
    });
    expect(allowed.ok).toBe(true);
  });
});

describe('save-as-template single-flight (finish-flow double tap)', () => {
  it('concurrent calls create one template; a later save still works', async () => {
    const example = template(true);
    const repository = createInMemoryWorkoutTemplateRepository([example]);
    const action = createSaveWorkoutAsTemplateAction();
    const input = {
      workout: finished(example),
      repository,
      ownerUserId: 'user-a',
      defaultTitle: 'Workout template',
      newId: ids(),
      now: NOW,
    };
    const [first, second] = await Promise.all([action(input), action(input)]);
    expect(first).toBe(second);
    expect(await repository.count('user-a')).toBe(1);
    const third = await action({ ...input, newId: ids() });
    expect(third.ok).toBe(true);
    expect(await repository.count('user-a')).toBe(2);
  });
});
