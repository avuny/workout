import { describe, expect, it, vi } from 'vitest';

// The workouts public surface re-exports its screens, which import
// react-native primitives; this suite exercises lib wiring only.
vi.mock('react-native', () => ({
  View: 'div',
  Text: 'span',
  Pressable: 'button',
  TextInput: 'input',
  FlatList: 'div',
  ScrollView: 'div',
  Alert: { alert: () => undefined },
  StyleSheet: { create: (styles: unknown) => styles },
}));
vi.mock('expo-router', () => ({
  useRouter: () => ({ push: () => undefined, back: () => undefined }),
  useLocalSearchParams: () => ({}),
}));
vi.mock('../../../db/client', () => ({ getLocalSqlite: async () => ({}) }));
vi.mock('../../auth', () => ({
  loadLocalSession: async () => null,
}));
import {
  createInMemoryWorkoutRepository,
  type Exercise,
  type WorkoutDetail,
} from '../../workouts';
import { finishFlowPrompt, workoutDetailToShape } from './finish-flow';
import { createInMemoryWorkoutTemplateRepository } from './repository';
import { startWorkoutFromTemplate } from './start';
import { draftToWorkoutTemplate } from './template';

/**
 * Route-wiring legs (agent-020 review of PR #22 at `d18c1b07`):
 * Quick start Start copies the template into Slice 5's active
 * workout with `sourceTemplateId`, and the finish flow picks the
 * update prompt vs save-as-template. In-memory stores only; the
 * SQLite acceptance scenario stays in acceptance.test.ts.
 */
const SQUAT = '11111111-1111-4111-8111-111111111111';
const OWNER = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const NOW = '2026-12-14T14:00:00.000Z';

const squat: Exercise = {
  id: SQUAT,
  createdAt: NOW,
  updatedAt: NOW,
  deletedAt: null,
  name: 'Squat',
  equipment: 'barbell',
  primaryMuscle: 'quadriceps',
  secondaryMuscles: [],
  exerciseType: 'weight-reps',
  assetUrl: null,
  isCustom: false,
  ownerUserId: null,
};

let nextId = 0;
const newId = () =>
  `00000000-0000-4000-8000-${String(++nextId).padStart(12, '0')}`;

function makeTemplate(isExample = false) {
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
    { newId, now: NOW, ownerUserId: isExample ? null : OWNER },
  );
  return { ...created, isExample };
}

describe('Quick start wiring', () => {
  it('Start copies the template into the active workout, template unchanged', async () => {
    const template = makeTemplate();
    const templateRepository = createInMemoryWorkoutTemplateRepository([
      template,
    ]);
    const workoutRepository = createInMemoryWorkoutRepository({
      exercises: [squat],
      newId,
      now: () => new Date(NOW),
    });
    const started = (await startWorkoutFromTemplate({
      templateId: template.id,
      ownerUserId: OWNER,
      templateRepository,
      workoutRepository,
    })) as WorkoutDetail;
    expect(started.workout.status).toBe('active');
    expect(started.workout.sourceTemplateId).toBe(template.id);
    expect(started.exercises[0]?.sets[0]?.weightKg).toBe(100);
    expect(started.exercises[0]?.sets[0]?.completedAt).toBeNull();

    // Editing during the workout never mutates the template (R3).
    const setId = started.exercises[0]!.sets[0]!.id;
    await workoutRepository.updateSet(started.workout.id, setId, {
      weightKg: 110,
    });
    const stored = await templateRepository.get(OWNER, template.id);
    expect(stored?.exercises[0]?.sets[0]?.weightKg).toBe(100);

    // Finish at the performed value: update prompt, not save-as (R4).
    await workoutRepository.completeSet(started.workout.id, setId);
    const finished = await workoutRepository.finishWorkout(started.workout.id);
    const shape = workoutDetailToShape(finished);
    expect(shape.sourceTemplateId).toBe(template.id);
    expect(finishFlowPrompt(shape, stored)).toEqual({
      kind: 'update-template',
      template: stored,
    });
  });

  it('example-started and plain finishes offer save-as-template', async () => {
    const example = makeTemplate(true);
    const templateRepository = createInMemoryWorkoutTemplateRepository([
      example,
    ]);
    const workoutRepository = createInMemoryWorkoutRepository({
      exercises: [squat],
      newId,
      now: () => new Date(NOW),
    });
    const started = (await startWorkoutFromTemplate({
      templateId: example.id,
      ownerUserId: OWNER,
      templateRepository,
      workoutRepository,
    })) as WorkoutDetail;
    const setId = started.exercises[0]!.sets[0]!.id;
    await workoutRepository.completeSet(started.workout.id, setId);
    const finished = await workoutRepository.finishWorkout(started.workout.id);
    expect(finishFlowPrompt(workoutDetailToShape(finished), example)).toEqual({
      kind: 'save-as-template',
    });

    // No source template at all: save-as, unless nothing to save.
    const plain = workoutDetailToShape(finished);
    expect(
      finishFlowPrompt({ ...plain, sourceTemplateId: null }, null),
    ).toEqual({ kind: 'save-as-template' });
    expect(
      finishFlowPrompt(
        { ...plain, sourceTemplateId: null, exercises: [] },
        null,
      ),
    ).toEqual({ kind: 'none' });
    expect(finishFlowPrompt({ ...plain, status: 'active' }, null)).toEqual({
      kind: 'none',
    });
  });

  it('starting a missing or foreign template fails before any write', async () => {
    const template = makeTemplate();
    const templateRepository = createInMemoryWorkoutTemplateRepository([
      template,
    ]);
    const workoutRepository = createInMemoryWorkoutRepository({
      exercises: [squat],
      newId,
      now: () => new Date(NOW),
    });
    await expect(
      startWorkoutFromTemplate({
        templateId: template.id,
        ownerUserId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
        templateRepository,
        workoutRepository,
      }),
    ).rejects.toThrow('no longer available');
    expect(
      await workoutRepository.getActiveWorkout(
        'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      ),
    ).toBeNull();
  });
});
