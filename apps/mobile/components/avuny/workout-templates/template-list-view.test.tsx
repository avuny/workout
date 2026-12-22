/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

// No globals in this config, so testing-library's auto-cleanup does not run.
afterEach(cleanup);

vi.mock('react-native', () => ({
  // Host elements that drop style: the themed Text passes a style array and
  // the kit buttons a style function, neither of which react-dom can set.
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
  ActivityIndicator: () => <span />,
  TextInput: 'input',
  StyleSheet: { create: (styles: unknown) => styles },
  useColorScheme: () => 'light',
}));

const { default: WorkoutTemplateListView } = await import(
  './template-list-view'
);
const { templatesCopy } = await import('../../../src/i18n/screen-copy');
const { createTranslator } = await import('../../../src/i18n/translate');

/**
 * #131 / PR #181: the four tall capture legs crashed on device rendering
 * TemplateRow — `TypeError: Cannot read property 'prototype' of undefined`
 * at TemplateRow -> exerciseCount -> translate -> entryText (logcat quoted
 * in PR #181 comment 7825959041). The undefined symbol is
 * `Intl.PluralRules`: present in Node, so every unit test passed, and
 * absent in Hermes, so `new Intl.PluralRules(locale)` throws on device.
 * This test mounts the row with the real catalogue copy and
 * `Intl.PluralRules` removed, which is the device condition; a
 * module-level assertion would pass while the screen dies.
 */
describe('template list view render without Intl.PluralRules (#131)', () => {
  it.each([
    ['en', '1 exercise', '3 sets'],
    ['ar', '1 تمرين', '3 مجموعة'],
  ] as const)(
    'renders TemplateRow plural copy in %s on a Hermes-shaped Intl',
    (locale, exerciseText, setText) => {
      const intl = Intl as { PluralRules?: unknown };
      const saved = intl.PluralRules;
      delete intl.PluralRules;
      try {
        render(
          <WorkoutTemplateListView
            canCreate
            copy={templatesCopy(createTranslator(locale)).list}
            error={null}
            exampleTemplates={[]}
            loading={false}
            onCreate={() => undefined}
            onEdit={() => undefined}
            onStart={() => undefined}
            templates={[
              {
                id: 'template-1',
                title: 'Push Day',
                isExample: false,
                exerciseCount: 1,
                setCount: 3,
                exerciseNames: ['Bench Press'],
              },
            ]}
          />,
        );
      } finally {
        intl.PluralRules = saved;
      }
      expect(screen.getByText('Push Day')).toBeTruthy();
      expect(
        screen.getByText(
          (_content, element) =>
            element?.textContent === `${exerciseText} · ${setText}`,
        ),
      ).toBeTruthy();
    },
  );
});

describe('template list view headings (#65)', () => {
  it('does not render the Quick start heading; My Templates leads', () => {
    render(
      <WorkoutTemplateListView
        canCreate
        copy={templatesCopy(createTranslator('en')).list}
        error={null}
        exampleTemplates={[]}
        loading={false}
        onCreate={() => undefined}
        onEdit={() => undefined}
        onStart={() => undefined}
        templates={[]}
      />,
    );
    expect(screen.queryByText('Quick start')).toBeNull();
    expect(screen.getByText('My Templates')).toBeTruthy();
  });
});
