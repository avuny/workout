/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(cleanup);

// The row's direction is a style on the Text, so the mock keeps it where a
// test can read it: a span carrying the writing direction it was given.
vi.mock('react-native', async () => {
  const React = await import('react');
  return {
    View: 'div',
    Pressable: 'button',
    Text: ({
      style,
      children,
    }: {
      style?: { writingDirection?: string };
      children?: unknown;
    }) =>
      React.createElement(
        'span',
        { 'data-direction': style?.writingDirection ?? null },
        children as never,
      ),
  };
});

const { default: WorkoutTemplateListView } = await import(
  './template-list-view'
);
const { templatesCopy } = await import('../../../i18n/screen-copy');
const { createTranslator } = await import('../../../i18n/translate');

/**
 * #179: the Workout tab's template rows showed English exercise names
 * running off the leading edge in Arabic, because the content inherited the
 * screen's direction and carried none of its own.
 */
function renderList(exerciseNames: string[], title: string) {
  render(
    <WorkoutTemplateListView
      canCreate
      copy={templatesCopy(createTranslator('ar')).list}
      error={null}
      exampleTemplates={[]}
      loading={false}
      onCreate={() => undefined}
      onEdit={() => undefined}
      onStart={() => undefined}
      templates={[
        {
          id: 'template-1',
          title,
          isExample: false,
          exerciseCount: exerciseNames.length,
          setCount: 3,
          exerciseNames,
        },
      ]}
    />,
  );
}

describe('template row direction (#179)', () => {
  it('gives an English exercise list its own LTR direction', () => {
    renderList(['Barbell Squat', 'Barbell Bench Press'], 'Full Body Foundations');
    expect(
      screen
        .getByText('Barbell Squat, Barbell Bench Press')
        .getAttribute('data-direction'),
    ).toBe('ltr');
    expect(
      screen.getByText('Full Body Foundations').getAttribute('data-direction'),
    ).toBe('ltr');
  });

  it('gives an Arabic exercise list its own RTL direction', () => {
    renderList(['تمرين الظهر', 'تمرين الصدر'], 'برنامج المبتدئ');
    expect(
      screen
        .getByText('تمرين الظهر, تمرين الصدر')
        .getAttribute('data-direction'),
    ).toBe('rtl');
    expect(
      screen.getByText('برنامج المبتدئ').getAttribute('data-direction'),
    ).toBe('rtl');
  });
});
