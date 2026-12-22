/**
 * @vitest-environment jsdom
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

// No globals in this config, so testing-library's auto-cleanup does not run.
afterEach(cleanup);

vi.mock('react-native', () => ({
  // Host elements that drop style and className: the card and themed Text
  // pass style arrays and the kit buttons a style function, none of which
  // react-dom can set.
  View: ({ children }: { children?: unknown }) => <div>{children as never}</div>,
  Text: ({ children }: { children?: unknown }) => <span>{children as never}</span>,
  Pressable: ({
    onPress,
    disabled,
    testID,
    children,
  }: {
    onPress?: () => void;
    disabled?: boolean;
    testID?: string;
    children?: unknown;
  }) => (
    <button data-testid={testID} disabled={disabled} onClick={onPress}>
      {children as never}
    </button>
  ),
  ActivityIndicator: () => <span />,
  useColorScheme: () => 'light',
}));

const { default: WorkoutTemplateSaveAsTemplateView } = await import(
  './save-as-template-view'
);
const { templatesCopy } = await import('../../../src/i18n/screen-copy');
const { createTranslator } = await import('../../../src/i18n/translate');

/**
 * #257: the finish-flow prompt rendered as unstyled text, so "Save
 * template" read as a label rather than a button. The view now composes
 * the kit's primary/outline buttons on a card; this test pins that both
 * actions are real pressables wired to their callbacks in both locales,
 * and that a coded refusal still surfaces. The bounded surface and the
 * Arabic mirroring are capture evidence, not something a DOM render can
 * claim.
 */
describe('save-as-template view (#257)', () => {
  it.each([
    ['en', 'Save as template?', 'Save template', 'Not now'],
    ['ar', 'حفظ كقالب؟', 'حفظ القالب', 'ليس الآن'],
  ] as const)(
    'renders title and both actions as buttons in %s',
    (locale, title, save, dismiss) => {
      const onSave = vi.fn();
      const onDismiss = vi.fn();
      render(
        <WorkoutTemplateSaveAsTemplateView
          copy={templatesCopy(createTranslator(locale)).saveAsTemplate}
          onDismiss={onDismiss}
          onSave={onSave}
        />,
      );
      expect(screen.getByText(title)).toBeTruthy();
      fireEvent.click(screen.getByText(save));
      expect(onSave).toHaveBeenCalledTimes(1);
      fireEvent.click(screen.getByText(dismiss));
      expect(onDismiss).toHaveBeenCalledTimes(1);
    },
  );

  // The capture leg dismisses this prompt by testID, because the copy is
  // translated; the ids must sit on the control whose press does the thing
  // the id names (#241).
  it('puts each capture testID on the control it names', () => {
    const onSave = vi.fn();
    const onDismiss = vi.fn();
    render(
      <WorkoutTemplateSaveAsTemplateView
        copy={templatesCopy(createTranslator('en')).saveAsTemplate}
        onDismiss={onDismiss}
        onSave={onSave}
      />,
    );
    fireEvent.click(screen.getByTestId('save-workout-as-template-dismiss'));
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(onSave).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('save-workout-as-template-save'));
    expect(onSave).toHaveBeenCalledTimes(1);
  });

  it('surfaces a coded refusal through the copy errors', () => {
    const copy = templatesCopy(createTranslator('en')).saveAsTemplate;
    render(
      <WorkoutTemplateSaveAsTemplateView
        copy={copy}
        error="exercises-required"
        onDismiss={() => undefined}
        onSave={() => undefined}
      />,
    );
    expect(screen.getByText(copy.errors['exercises-required'])).toBeTruthy();
  });
});
