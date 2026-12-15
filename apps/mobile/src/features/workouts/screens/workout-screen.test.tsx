/**
 * @vitest-environment jsdom
 */
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Entitlements } from '@avuny/workout-contracts';
import type {
  ExercisePickerSource,
  WorkoutRepository,
} from '../lib/repository';
import type { Exercise, WorkoutDetail } from '../types';

/**
 * #15 slice 3 screen gate (agent-011 review of PR #58): mounting the
 * real workout screen with an injected repository and entitlements
 * proves the `max-exercises-per-workout` gate where the user meets
 * it — at cap, adding shows the localised upgrade copy and writes
 * nothing; after removing (tombstoning) one entry the picker opens
 * and the add goes through. The stub repository keeps the
 * tombstoned row in the detail it returns (the detail type carries
 * tombstoned rows), so the picker opening at 2 rows / 1 live only
 * holds if the screen counts live entries. The second case proves
 * the write-time re-check's refusal: the picker opens below the
 * cap, the gate tightens to the live count before selection (a
 * downgrade/cache refresh landing while the picker is open — the
 * screen re-reads the supplied entitlements on every render, while
 * its detail is the state the select handler closes over), and the
 * select must write nothing and keep the picker open. Removing
 * the re-check block fails that case. react-native primitives map
 * to host elements, as in the auth screen tests.
 */
vi.mock('react-native', () => ({
  View: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  Text: ({ children }: { children?: React.ReactNode }) => (
    <span>{children}</span>
  ),
  ScrollView: ({ children }: { children?: React.ReactNode }) => (
    <div>{children}</div>
  ),
  FlatList: ({
    data,
    keyExtractor,
    renderItem,
  }: {
    data: readonly unknown[];
    keyExtractor: (item: never) => string;
    renderItem: (info: { item: never }) => React.ReactNode;
  }) => (
    <div>
      {data.map((item) => (
        <div key={keyExtractor(item as never)}>
          {renderItem({ item: item as never })}
        </div>
      ))}
    </div>
  ),
  TextInput: (props: {
    accessibilityLabel?: string;
    placeholder?: string;
    value?: string;
    onChangeText?: (value: string) => void;
  }) => (
    <input
      aria-label={props.accessibilityLabel}
      placeholder={props.placeholder}
      value={props.value ?? ''}
      onChange={(event) => props.onChangeText?.(event.target.value)}
    />
  ),
  Pressable: (props: {
    children?: React.ReactNode;
    disabled?: boolean;
    onPress?: () => void;
  }) => (
    <button disabled={props.disabled} onClick={props.onPress}>
      {props.children}
    </button>
  ),
  StyleSheet: { create: (styles: unknown) => styles },
}));
vi.mock('../../auth', () => ({
  loadLocalSession: vi.fn(async () => null),
}));
vi.mock('../lib/local-repository', () => ({
  getLocalWorkoutRepository: vi.fn(),
}));
vi.mock('../../../entitlements/local', () => ({
  getLocalEntitlementStore: vi.fn(),
  loadEffectiveEntitlements: vi.fn(),
  refreshEntitlementsOnLaunch: vi.fn(),
}));

const { default: WorkoutScreen } = await import('./workout-screen');

afterEach(cleanup);

const T0 = '2026-12-15T12:00:00.000Z';
const WORKOUT_ID = '99999999-9999-4999-8999-999999999999';

function exercise(id: string, name: string): Exercise {
  return {
    id,
    name,
    equipment: 'barbell',
    primaryMuscle: 'chest',
    secondaryMuscles: [],
    exerciseType: 'weight-reps',
    assetUrl: null,
    isCustom: false,
    ownerUserId: null,
    createdAt: T0,
    updatedAt: T0,
    deletedAt: null,
  };
}

const bench = exercise('11111111-1111-4111-8111-111111111111', 'Bench Press');
const row = exercise('22222222-2222-4222-8222-222222222222', 'Barbell Row');
const squat = exercise('33333333-3333-4333-8333-333333333333', 'Squat');

function entry(
  id: string,
  exerciseRow: Exercise,
  position: number,
  deletedAt: string | null = null,
): WorkoutDetail['exercises'][number] {
  return {
    workoutExercise: {
      id,
      workoutId: WORKOUT_ID,
      exerciseId: exerciseRow.id,
      position,
      restSeconds: 120,
      notes: null,
      createdAt: T0,
      updatedAt: T0,
      deletedAt,
    },
    exercise: exerciseRow,
    sets: [],
  };
}

function detail(exercises: WorkoutDetail['exercises']): WorkoutDetail {
  return {
    workout: {
      id: WORKOUT_ID,
      ownerUserId: null,
      sourceTemplateId: null,
      title: null,
      notes: null,
      status: 'active',
      startedAt: T0,
      finishedAt: null,
      restEndsAt: null,
      restDurationSeconds: null,
      createdAt: T0,
      updatedAt: T0,
      deletedAt: null,
    },
    exercises,
  };
}

const entitlements: Entitlements = {
  plan: 'free',
  planId: null,
  features: [],
  limits: {
    'max-templates': 3,
    'max-exercises-per-workout': 2,
    'max-custom-exercises': 5,
  },
  expiresAt: null,
  version: 1,
  issuedAt: T0,
  source: 'default',
};

describe('workout screen entitlement gate (#15 slice 3)', () => {
  it('at cap shows upgrade copy and writes nothing; tombstoning one entry frees the add', async () => {
    const benchEntry = entry('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', bench, 0);
    const rowEntry = entry('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', row, 1);
    let current = detail([benchEntry, rowEntry]);

    const addExercise = vi.fn(
      async (_workoutId: string, exerciseId: string) => {
        const picked = [bench, row, squat].find((e) => e.id === exerciseId);
        if (!picked) throw new Error('unknown exercise');
        current = detail([
          ...current.exercises,
          entry('cccccccc-cccc-4ccc-8ccc-cccccccccccc', picked, 2),
        ]);
        return current;
      },
    );
    const removeExercise = vi.fn(
      async (_workoutId: string, workoutExerciseId: string) => {
        // Removal tombstones: the row stays in the returned detail
        // with deletedAt stamped, it does not vanish.
        current = detail(
          current.exercises.map((e) =>
            e.workoutExercise.id === workoutExerciseId
              ? {
                  ...e,
                  workoutExercise: { ...e.workoutExercise, deletedAt: T0 },
                }
              : e,
          ),
        );
        return current;
      },
    );
    const repository = {
      getActiveWorkout: vi.fn(async () => current),
      getWeightUnit: vi.fn(async () => 'kg' as const),
      previousHints: vi.fn(async () => []),
      addExercise,
      removeExercise,
    } as unknown as WorkoutRepository;
    const pickerSource: ExercisePickerSource = {
      listPickerExercises: vi.fn(async () => [bench, row, squat]),
    };

    render(
      <WorkoutScreen
        repository={repository}
        pickerSource={pickerSource}
        ownerUserId={null}
        entitlements={entitlements}
        locale="en"
      />,
    );
    expect(await screen.findByText('Bench Press')).toBeTruthy();
    expect(screen.getByText('Barbell Row')).toBeTruthy();

    // At the cap of 2 live entries: upgrade copy, picker stays
    // closed, and nothing is written.
    fireEvent.click(screen.getByRole('button', { name: 'Add exercise' }));
    expect(
      await screen.findByText(
        'Your plan allows 2 exercises per workout. Upgrade to add more.',
      ),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
    expect(addExercise).not.toHaveBeenCalled();
    expect(
      current.exercises.filter((e) => e.workoutExercise.deletedAt === null),
    ).toHaveLength(2);

    // Remove one entry: detail still carries 2 rows, 1 live.
    fireEvent.click(screen.getAllByRole('button', { name: 'Remove' })[0]);
    await waitFor(() =>
      expect(
        screen.queryByText(
          'Your plan allows 2 exercises per workout. Upgrade to add more.',
        ),
      ).toBeNull(),
    );
    expect(removeExercise).toHaveBeenCalledWith(
      WORKOUT_ID,
      benchEntry.workoutExercise.id,
    );
    expect(current.exercises).toHaveLength(2);
    expect(
      current.exercises.filter((e) => e.workoutExercise.deletedAt === null),
    ).toHaveLength(1);

    // The tombstone does not count toward the cap: the picker opens
    // (2 rows would block if tombstones counted), and selecting
    // persists the add. (This is the re-check's allow path only;
    // its refusal is the next case.)
    fireEvent.click(screen.getByRole('button', { name: 'Add exercise' }));
    expect(await screen.findByRole('button', { name: 'Close' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Squat/ }));
    await waitFor(() =>
      expect(addExercise).toHaveBeenCalledWith(WORKOUT_ID, squat.id),
    );
    expect(await screen.findByText('Squat')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
    expect(
      current.exercises
        .filter((e) => e.workoutExercise.deletedAt === null)
        .map((e) => e.exercise.name),
    ).toEqual(['Barbell Row', 'Squat']);
  });

  it('write-time re-check refuses when the gate tightens to the live count while the picker is open', async () => {
    // One live entry against a cap of two: the picker opens.
    const current = detail([
      entry('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', bench, 0),
    ]);
    const addExercise = vi.fn(async () => current);
    const repository = {
      getActiveWorkout: vi.fn(async () => current),
      getWeightUnit: vi.fn(async () => 'kg' as const),
      previousHints: vi.fn(async () => []),
      addExercise,
      removeExercise: vi.fn(async () => current),
    } as unknown as WorkoutRepository;
    const pickerSource: ExercisePickerSource = {
      listPickerExercises: vi.fn(async () => [bench, row, squat]),
    };

    const { rerender } = render(
      <WorkoutScreen
        repository={repository}
        pickerSource={pickerSource}
        ownerUserId={null}
        entitlements={entitlements}
        locale="en"
      />,
    );
    expect(await screen.findByText('Bench Press')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Add exercise' }));
    expect(await screen.findByRole('button', { name: 'Close' })).toBeTruthy();

    // The gate moves to the live count before selection (downgrade /
    // entitlement refresh landing while the picker is open). Only
    // the select handler's write-time re-check can stop this add:
    // the picker-open check already passed.
    rerender(
      <WorkoutScreen
        repository={repository}
        pickerSource={pickerSource}
        ownerUserId={null}
        entitlements={{
          ...entitlements,
          limits: { ...entitlements.limits, 'max-exercises-per-workout': 1 },
        }}
        locale="en"
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Squat/ }));

    expect(
      await screen.findByText(
        'Your plan allows 1 exercises per workout. Upgrade to add more.',
      ),
    ).toBeTruthy();
    expect(addExercise).not.toHaveBeenCalled();
    // Blocked stays in the picker with the prompt; nothing written.
    expect(screen.getByRole('button', { name: 'Close' })).toBeTruthy();
    expect(
      current.exercises.filter((e) => e.workoutExercise.deletedAt === null),
    ).toHaveLength(1);
  });
});
