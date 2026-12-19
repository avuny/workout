/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

// No globals in this config, so testing-library's auto-cleanup does not run.
afterEach(cleanup);

vi.mock('react-native', () => ({
  // Host elements that drop style: the themed Text passes a style array,
  // which react-dom cannot set.
  View: ({ children }: { children?: unknown }) => <div>{children as never}</div>,
  Text: ({ children }: { children?: unknown }) => <span>{children as never}</span>,
  Pressable: ({
    onPress,
    disabled,
    children,
  }: {
    onPress?: () => void;
    disabled?: boolean;
    children?: unknown;
  }) => (
    <button disabled={disabled} onClick={onPress}>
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
