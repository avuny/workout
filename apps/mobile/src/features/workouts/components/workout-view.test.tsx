/**
 * @vitest-environment jsdom
 */
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

// No globals in this config, so testing-library's auto-cleanup does not run.
afterEach(cleanup);

vi.mock('react-native', () => ({
  // Host elements that drop style: the themed Text passes a style array,
  // which react-dom cannot set.
  // testID reaches the DOM as data-testid, because the strip and the set
  // controls are asserted by structure and never by their copy: a label is
  // translated and a test that reads one breaks in the other locale (#235).
  View: ({ children, testID }: { children?: unknown; testID?: string }) => (
    <div data-testid={testID}>{children as never}</div>
  ),
  Text: ({ children, testID }: { children?: unknown; testID?: string }) => (
    <span data-testid={testID}>{children as never}</span>
  ),
  Pressable: ({
    onPress,
    disabled,
    children,
    testID,
  }: {
    onPress?: () => void;
    disabled?: boolean;
    children?: unknown;
    testID?: string;
  }) => (
    <button data-testid={testID} disabled={disabled} onClick={onPress}>
      {children as never}
    </button>
  ),
  ScrollView: ({ children }: { children?: unknown }) => (
    <div>{children as never}</div>
  ),
  TextInput: 'input',
  StyleSheet: { create: (styles: unknown) => styles },
  useColorScheme: () => 'light',
}));

const { WorkoutView } = await import('./workout-view');
const { workoutCopy } = await import('../../../i18n/screen-copy');
const { createTranslator } = await import('../../../i18n/translate');

/**
 * #65, owner's ruling relayed in PR #227 comment 7854778282: drop the
 * orphan "Start workout" label from the empty state, do not give it
 * content. In the frame it sat between "No workout in progress." and
 * "My Templates" with nothing of its own under it — the same defect as
 * the "Quick start" heading this PR removes one section down.
 */
describe('workout view empty state (#65)', () => {
  it('does not render the Start workout label; title and empty line remain', () => {
    render(
      <WorkoutView
        confirmingDiscard={false}
        copy={workoutCopy(createTranslator('en')).workout}
        detail={null}
        error={null}
        hintsByExerciseId={{}}
        loading={false}
        now={new Date('2026-12-19T00:00:00Z')}
        onAddExercise={() => undefined}
        onAddSet={() => undefined}
        onCancelDiscard={() => undefined}
        onConfirmDiscard={() => undefined}
        onDiscard={() => undefined}
        onFinish={() => undefined}
        onMoveExercise={() => undefined}
        onRemoveExercise={() => undefined}
        onRemoveSet={() => undefined}
        onSetFieldChange={() => undefined}
        onSkipRest={() => undefined}
        onStart={() => undefined}
        onToggleSetComplete={() => undefined}
        onWeightUnitChange={() => undefined}
        weightUnit="kg"
      />,
    );
    expect(screen.queryByText('Start workout')).toBeNull();
    expect(screen.getByText('Workout')).toBeTruthy();
    expect(screen.getByText('No workout in progress.')).toBeTruthy();
  });
});

/**
 * The session loop (#240), slice 1 of the owner's logging spec.
 *
 * Two things are asserted here and nowhere else: that the empty state has
 * a control that starts a session, and that the metrics strip moves when a
 * set is completed. The second one is the spec's own interaction rule, so
 * it is asserted by value on both sides of the change rather than by the
 * presence of a label: a test that only found the words "Volume" and "Sets"
 * would pass on a strip frozen at zero, which is the false green #216 spent
 * three rounds on.
 */
const STARTED_AT = '2026-12-19T00:00:00Z';
const NOW = new Date('2026-12-19T00:12:34Z');

function detail(completed: boolean) {
  const id = '11111111-1111-4111-8111-111111111111';
  return {
    workout: {
      id,
      createdAt: STARTED_AT,
      updatedAt: STARTED_AT,
      deletedAt: null,
      ownerUserId: null,
      sourceTemplateId: null,
      title: null,
      notes: null,
      status: 'active' as const,
      startedAt: STARTED_AT,
      finishedAt: null,
      restEndsAt: null,
      restDurationSeconds: null,
    },
    exercises: [
      {
        workoutExercise: {
          id: '22222222-2222-4222-8222-222222222222',
          createdAt: STARTED_AT,
          updatedAt: STARTED_AT,
          deletedAt: null,
          workoutId: id,
          exerciseId: '33333333-3333-4333-8333-333333333333',
          position: 0,
          restSeconds: 120,
          notes: null,
        },
        exercise: {
          id: '33333333-3333-4333-8333-333333333333',
          createdAt: STARTED_AT,
          updatedAt: STARTED_AT,
          deletedAt: null,
          name: 'Barbell Squat',
          equipment: 'barbell' as const,
          primaryMuscle: 'quadriceps' as const,
          secondaryMuscles: [],
          exerciseType: 'weight-reps' as const,
          assetUrl: null,
          isCustom: false,
          ownerUserId: null,
        },
        sets: [
          {
            id: '44444444-4444-4444-8444-444444444444',
            createdAt: STARTED_AT,
            updatedAt: STARTED_AT,
            deletedAt: null,
            workoutExerciseId: '22222222-2222-4222-8222-222222222222',
            position: 0,
            weightKg: 80,
            reps: 12,
            durationSeconds: null,
            distanceMeters: null,
            completedAt: completed ? '2026-12-19T00:05:00Z' : null,
          },
        ],
      },
    ],
  };
}

function view(
  options: {
    detail?: ReturnType<typeof detail> | null;
    onStart?: () => void;
    weightUnit?: 'kg' | 'lb';
    /** Render without the frozen clock, the way the screen does. */
    live?: boolean;
  } = {},
) {
  return (
    <WorkoutView
      confirmingDiscard={false}
      copy={workoutCopy(createTranslator('en')).workout}
      detail={options.detail === undefined ? null : options.detail}
      error={null}
      hintsByExerciseId={{}}
      loading={false}
      now={options.live ? undefined : NOW}
      onAddExercise={() => undefined}
      onAddSet={() => undefined}
      onCancelDiscard={() => undefined}
      onConfirmDiscard={() => undefined}
      onDiscard={() => undefined}
      onFinish={() => undefined}
      onMoveExercise={() => undefined}
      onRemoveExercise={() => undefined}
      onRemoveSet={() => undefined}
      onSetFieldChange={() => undefined}
      onSkipRest={() => undefined}
      onStart={options.onStart ?? (() => undefined)}
      onToggleSetComplete={() => undefined}
      onWeightUnitChange={() => undefined}
      weightUnit={options.weightUnit ?? 'kg'}
    />
  );
}

function strip(id: string): string {
  return screen.getByTestId(id).textContent ?? '';
}

describe('workout session loop (#240)', () => {
  it('starts an empty session from the empty state, and the label is not the one #227 removed', () => {
    const onStart = vi.fn();
    render(view({ onStart }));
    fireEvent.click(screen.getByTestId('workout-start-empty'));
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Start Empty Workout')).toBeTruthy();
    // #65's ruling stands: the orphan "Start workout" heading is gone, and
    // this is a control that starts a session, not a heading with nothing
    // under it.
    expect(screen.queryByText('Start workout')).toBeNull();
    // Nothing to summarise yet, so a strip of zeros would be a lie.
    expect(screen.queryByTestId('workout-strip')).toBeNull();
  });

  it('moves Sets and Volume when a set is completed', () => {
    const { rerender } = render(view({ detail: detail(false) }));
    expect(strip('workout-strip-sets')).toBe('0/1');
    expect(strip('workout-strip-volume')).toBe('0 kg');
    expect(strip('workout-strip-duration')).toBe('12:34');

    rerender(view({ detail: detail(true) }));
    expect(strip('workout-strip-sets')).toBe('1/1');
    expect(strip('workout-strip-volume')).toBe('960 kg');
  });

  it('runs its own clock when the screen does not hand it one', () => {
    // The screen used to hold the tick, which re-rendered the whole session
    // every second. The clock lives in the two durations now, so this is the
    // assertion that keeps the strip live without the screen driving it.
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date(STARTED_AT));
      render(view({ detail: detail(false), live: true }));
      expect(strip('workout-strip-duration')).toBe('0:00');
      // Advancing the fake timers advances the clock they run on, so this is
      // two seconds of a real session, not two ticks against a frozen time.
      act(() => {
        vi.advanceTimersByTime(2000);
      });
      expect(strip('workout-strip-duration')).toBe('0:02');
    } finally {
      vi.useRealTimers();
    }
  });

  it('shows volume in the display unit the session is set to', () => {
    render(view({ detail: detail(true), weightUnit: 'lb' }));
    // 960 kg in pounds, to one decimal, labelled with the lb copy: the same
    // rule History follows, so the session and the record cannot disagree.
    expect(strip('workout-strip-volume')).toBe('2116.4 lb');
  });
});
