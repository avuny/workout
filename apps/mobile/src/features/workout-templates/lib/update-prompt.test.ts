import { describe, expect, it } from 'vitest';
import type { WorkoutShape, WorkoutTemplate } from '../types';
import { createInMemoryWorkoutTemplateRepository } from './repository';
import {
  draftToWorkoutTemplate,
  workoutTemplateToStartedWorkout,
} from './template';
import {
  resolveUpdateWorkoutTemplatePrompt,
  shouldPromptUpdateWorkoutTemplate,
} from './update-prompt';

const SQUAT = '11111111-1111-4111-8111-111111111111';
const NOW = '2026-12-13T17:00:00.000Z';

function ids() {
  let next = 100;
  return () => `00000000-0000-4000-8000-${String(++next).padStart(12, '0')}`;
}

function template(isExample = false): WorkoutTemplate {
  const created = draftToWorkoutTemplate(
    {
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
      ],
    },
    { newId: ids(), now: NOW, ownerUserId: 'user-a' },
  );
  return { ...created, isExample };
}

function finished(
  from: WorkoutTemplate,
  weightKg: number,
  completed = true,
): WorkoutShape {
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
      sets: exercise.sets.map((set) => ({
        ...set,
        weightKg,
        completedAt: completed ? NOW : null,
      })),
    })),
  };
}

describe('update-template prompt (spec R4, default no)', () => {
  it('does not prompt when the finished workout matches the template', () => {
    const mine = template();
    expect(shouldPromptUpdateWorkoutTemplate(mine, finished(mine, 100))).toBe(
      false,
    );
  });

  it('prompts only for a changed, finished, own, non-example template workout', () => {
    const mine = template();
    const changed = finished(mine, 110);
    expect(shouldPromptUpdateWorkoutTemplate(mine, changed)).toBe(true);
    expect(
      shouldPromptUpdateWorkoutTemplate(mine, {
        ...changed,
        status: 'active',
      }),
    ).toBe(false);
    expect(
      shouldPromptUpdateWorkoutTemplate(mine, {
        ...changed,
        sourceTemplateId: 'other',
      }),
    ).toBe(false);
    expect(
      shouldPromptUpdateWorkoutTemplate(mine, {
        ...changed,
        ownerUserId: 'user-b',
      }),
    ).toBe(false);
    const example = template(true);
    expect(
      shouldPromptUpdateWorkoutTemplate(example, finished(example, 110)),
    ).toBe(false);
    // An uncompleted set never becomes a target, so it alone is no change
    // worth prompting about beyond the performed values.
    expect(
      shouldPromptUpdateWorkoutTemplate(mine, finished(mine, 110, false)),
    ).toBe(true);
  });

  it('declines by default and writes nothing', async () => {
    const mine = template();
    const repository = createInMemoryWorkoutTemplateRepository([mine]);
    const result = await resolveUpdateWorkoutTemplatePrompt({
      template: mine,
      workout: finished(mine, 110),
      repository,
      ownerUserId: 'user-a',
      newId: ids(),
      now: NOW,
    });
    expect(result.outcome).toBe('declined');
    expect(result.template).toBe(mine);
    const stored = await repository.get('user-a', mine.id);
    expect(stored?.exercises[0]?.sets[0]?.weightKg).toBe(100);
  });

  it('accept persists the performed values to the local repository', async () => {
    const mine = template();
    const repository = createInMemoryWorkoutTemplateRepository([mine]);
    const result = await resolveUpdateWorkoutTemplatePrompt({
      template: mine,
      workout: finished(mine, 110),
      accept: true,
      repository,
      ownerUserId: 'user-a',
      newId: ids(),
      now: NOW,
    });
    expect(result.outcome).toBe('updated');
    const stored = await repository.get('user-a', mine.id);
    expect(stored?.exercises[0]?.sets[0]?.weightKg).toBe(110);
    expect(stored?.id).toBe(mine.id);
  });

  it('never prompts or writes when every exercise was removed', async () => {
    const mine = template();
    const emptied = { ...finished(mine, 110), exercises: [] };
    expect(shouldPromptUpdateWorkoutTemplate(mine, emptied)).toBe(false);
    const repository = createInMemoryWorkoutTemplateRepository([mine]);
    const result = await resolveUpdateWorkoutTemplatePrompt({
      template: mine,
      workout: emptied,
      accept: true,
      repository,
      ownerUserId: 'user-a',
      newId: ids(),
      now: NOW,
    });
    expect(result.outcome).toBe('not-eligible');
    const stored = await repository.get('user-a', mine.id);
    expect(stored?.exercises).toHaveLength(1);
  });

  it('returns not-eligible for a mismatched owner instead of throwing', async () => {
    const mine = template();
    const repository = createInMemoryWorkoutTemplateRepository([mine]);
    const result = await resolveUpdateWorkoutTemplatePrompt({
      template: mine,
      workout: finished(mine, 110),
      accept: true,
      repository,
      ownerUserId: 'user-b',
      newId: ids(),
      now: NOW,
    });
    expect(result.outcome).toBe('not-eligible');
    const stored = await repository.get('user-a', mine.id);
    expect(stored?.exercises[0]?.sets[0]?.weightKg).toBe(100);
  });

  it('never writes for an ineligible prompt, even when accepted', async () => {
    const example = template(true);
    const repository = createInMemoryWorkoutTemplateRepository([example]);
    const result = await resolveUpdateWorkoutTemplatePrompt({
      template: example,
      workout: finished(example, 110),
      accept: true,
      repository,
      ownerUserId: 'user-a',
      newId: ids(),
      now: NOW,
    });
    expect(result.outcome).toBe('not-eligible');
    const stored = await repository.get('user-a', example.id);
    expect(stored?.exercises[0]?.sets[0]?.weightKg).toBe(100);
  });
});
