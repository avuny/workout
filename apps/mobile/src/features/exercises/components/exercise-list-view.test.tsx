/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen } from '@testing-library/react';
import type { CSSProperties, ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

// No globals in this config, so testing-library's auto-cleanup does not run.
afterEach(cleanup);

/**
 * Gate failure at 1a10b302 (comment 7827228938): `exercises ar (dark)`
 * measured a content luminance spread of 19.2 < 40 - the text was painted
 * in the surface colour. The view imported Text from react-native, which
 * paints platform black in both schemes; every other feature reads the
 * themed Text from src/ui. This renders the list inside a dark
 * ThemeProvider and asserts the title and a row resolve the dark
 * foreground token, which the react-native import could not do.
 */
vi.mock('react-native', () => {
  type AnyProps = Record<string, unknown> & {
    children?: ReactNode;
    style?: unknown;
  };
  // Kit buttons pass style as a function of the pressed state; resolve
  // it unpressed the way react-native would before flattening.
  const flatten = (style: unknown): CSSProperties =>
    (typeof style === 'function'
      ? flatten(
          (style as (state: { pressed: boolean }) => unknown)({
            pressed: false,
          }),
        )
      : Array.isArray(style)
        ? Object.assign({}, ...style.map(flatten))
        : (style ?? {})) as CSSProperties;
  return {
    StyleSheet: { create: (styles: unknown) => styles },
    ActivityIndicator: () => null,
    useColorScheme: () => 'dark',
    View: ({ style, children }: AnyProps) => (
      <div style={flatten(style)}>{children}</div>
    ),
    Text: ({ style, children }: AnyProps) => (
      <span style={flatten(style)}>{children}</span>
    ),
    Pressable: ({ style, children }: AnyProps) => (
      <button style={flatten(style)}>{children}</button>
    ),
    ScrollView: ({ children }: AnyProps) => <div>{children}</div>,
    TextInput: ({
      accessibilityLabel,
      style,
      placeholderTextColor,
      placeholder,
    }: AnyProps) => (
      <input
        aria-label={accessibilityLabel as string}
        data-placeholder-colour={placeholderTextColor as string}
        placeholder={placeholder as string}
        style={flatten(style)}
      />
    ),
    FlatList: ({
      data,
      renderItem,
    }: {
      data: unknown[];
      renderItem: (info: { item: unknown }) => ReactNode;
    }) => <div>{data.map((item) => renderItem({ item }))}</div>,
  };
});

const { ExerciseListView } = await import('./exercise-list-view');
const { ThemeProvider } = await import('../../../ui/theme');
const { darkPalette } = await import('../../../ui/tokens');

const rgb = (hex: string): string => {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`;
};

const COPY = {
  title: 'Exercises',
  searchPlaceholder: 'Search exercises',
  alphabetical: 'A-Z',
  recent: 'Recent',
  allEquipment: 'All equipment',
  allMuscles: 'All muscles',
  loading: 'Loading',
  empty: 'No exercises',
  custom: 'custom',
  create: 'Create',
  enumLabels: {},
};

const EXERCISE = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Barbell Bench Press',
  equipment: 'barbell' as const,
  primaryMuscle: 'chest' as const,
  secondaryMuscles: ['triceps' as const],
  exerciseType: 'weight-reps' as const,
  assetUrl: null,
  isCustom: false,
  ownerUserId: null,
  createdAt: '2026-12-14T09:00:00.000Z',
  updatedAt: '2026-12-14T09:00:00.000Z',
  deletedAt: null,
  catalogVersion: 3,
};

describe('exercise list view dark scheme (#131 gate)', () => {
  it('paints title, row and search input with dark theme tokens', () => {
    render(
      <ThemeProvider scheme="dark">
        <ExerciseListView
          copy={COPY}
          exercises={[EXERCISE]}
          query=""
          mode="alphabetical"
          equipment={null}
          muscle={null}
          loading={false}
          error={null}
          onQueryChange={() => undefined}
          onModeChange={() => undefined}
          onEquipmentChange={() => undefined}
          onMuscleChange={() => undefined}
          onSelect={() => undefined}
          onCreate={() => undefined}
        />
      </ThemeProvider>,
    );
    const foreground = rgb(darkPalette.foreground);
    expect(screen.getByText(COPY.title).style.color).toBe(foreground);
    expect(screen.getByText(EXERCISE.name).style.color).toBe(foreground);
    const search = screen.getByLabelText(COPY.searchPlaceholder);
    expect(search.style.color).toBe(foreground);
    expect(search.getAttribute('data-placeholder-colour')).toBe(
      darkPalette.subtleForeground,
    );
  });
});
