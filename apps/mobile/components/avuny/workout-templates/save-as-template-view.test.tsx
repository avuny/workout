/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import WorkoutTemplateSaveAsTemplateView from './save-as-template-view';

afterEach(cleanup);

vi.mock('react-native', () => ({
  View: ({ children }: { children?: unknown }) => (
    <div>{children as never}</div>
  ),
  Text: ({ children }: { children?: unknown }) => <span>{children as never}</span>,
  Pressable: ({
    onPress,
    testID,
    children,
  }: {
    onPress?: () => void;
    testID?: string;
    children?: unknown;
  }) => (
    <button data-testid={testID} onClick={onPress}>
      {children as never}
    </button>
  ),
}));

const copy = {
  title: 'Save as template?',
  body: 'Save this workout as a template you can start again.',
  save: 'Save template',
  dismiss: 'Not now',
  errors: {
    'workout-not-finished': 'That workout is not finished.',
    'workout-deleted': 'That workout was deleted.',
    'owner-mismatch': 'That workout belongs to someone else.',
    'exercises-required': 'Add an exercise before saving a template.',
    'template-limit': 'You have reached your template limit.',
  },
};

/**
 * The capture leg dismisses this prompt by testID, because a modal is its own
 * window and the tab underneath it is not in the tree while it is up. The
 * harness can only rely on that if the ids exist and sit on the control whose
 * press does the thing the id names (#241, run 50604649928).
 */
describe('the save-as-template prompt names its two controls', () => {
  it('puts the dismiss id on the control that dismisses', () => {
    const onDismiss = vi.fn();
    const onSave = vi.fn();
    render(
      <WorkoutTemplateSaveAsTemplateView
        copy={copy}
        onDismiss={onDismiss}
        onSave={onSave}
      />,
    );
    screen.getByTestId('save-workout-as-template-dismiss').click();
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(onSave).not.toHaveBeenCalled();
  });

  it('puts the save id on the control that saves', () => {
    const onDismiss = vi.fn();
    const onSave = vi.fn();
    render(
      <WorkoutTemplateSaveAsTemplateView
        copy={copy}
        onDismiss={onDismiss}
        onSave={onSave}
      />,
    );
    screen.getByTestId('save-workout-as-template-save').click();
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('shows the coded error where the copy says it will', () => {
    render(
      <WorkoutTemplateSaveAsTemplateView
        copy={copy}
        error="template-limit"
        onDismiss={() => undefined}
        onSave={() => undefined}
      />,
    );
    expect(screen.getByText(copy.errors['template-limit'])).toBeTruthy();
  });
});
