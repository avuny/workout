/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(cleanup);

vi.mock('react-native', () => ({
  View: ({ children }: { children?: unknown }) => (
    <div>{children as never}</div>
  ),
  Text: ({
    children,
    accessibilityRole,
  }: {
    children?: unknown;
    accessibilityRole?: string;
  }) => <span role={accessibilityRole}>{children as never}</span>,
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
  ActivityIndicator: () => <span />,
  TextInput: 'input',
  StyleSheet: { create: (styles: unknown) => styles },
  useColorScheme: () => 'light',
}));

const { default: WorkoutTemplateEditorView } =
  await import('./template-editor-view');
const { templatesCopy } = await import('../../../src/i18n/screen-copy');
const { createTranslator } = await import('../../../src/i18n/translate');

/**
 * #230: every screen titles itself (the root navigator is headerless),
 * but the template editor rendered no title at all. The editor view
 * now leads with its own heading — "New template" when creating,
 * "Edit template" when editing — from the catalogue in both locales.
 */
describe('template editor view heading (#230)', () => {
  it.each([
    ['en', false, 'New template'],
    ['en', true, 'Edit template'],
    ['ar', false, 'قالب جديد'],
    ['ar', true, 'تعديل القالب'],
  ] as const)(
    'renders the %s heading (editing=%s) as a header',
    (locale, editing, heading) => {
      const copy = templatesCopy(createTranslator(locale)).editor;
      render(
        <WorkoutTemplateEditorView
          copy={copy}
          draft={{ title: '', notes: null, exercises: [] }}
          errors={[]}
          exerciseNamesById={{}}
          exerciseTypesById={{}}
          heading={editing ? copy.editTitle : copy.newTitle}
          onAddExercise={() => undefined}
          onAddSet={() => undefined}
          onCancel={() => undefined}
          onChangeNotes={() => undefined}
          onChangeSet={() => undefined}
          onChangeTitle={() => undefined}
          onMoveExercise={() => undefined}
          onRemoveExercise={() => undefined}
          onRemoveSet={() => undefined}
          onSave={() => undefined}
          saving={false}
        />,
      );
      expect(screen.getByRole('header').textContent).toBe(heading);
    },
  );
});
