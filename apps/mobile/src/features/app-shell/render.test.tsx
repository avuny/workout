/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen } from '@testing-library/react';
import type { CSSProperties, ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

/**
 * Component-level evidence for #25: the repo has no device or emulator, so the
 * screens are rendered here with react-native's primitives mapped to plain
 * host elements. This proves what the components render and how the glyph is
 * tinted; it does not prove native layout, gestures or tab-state preservation.
 * The empty copy the History and Workout routes actually render is asserted in
 * `route-empty-states.test.ts`, since those tabs no longer use the app-shell
 * empty state. Measure renders it through the catalogue container (#131).
 */
vi.mock('react-native', () => {
  type AnyProps = Record<string, unknown> & { children?: ReactNode; style?: unknown };
  const flatten = (style: unknown): CSSProperties =>
    (Array.isArray(style)
      ? Object.assign({}, ...style.map(flatten))
      : ((style ?? {}) as Record<string, unknown>)) as CSSProperties;
  return {
    StyleSheet: { create: (styles: unknown) => styles },
    useColorScheme: () => 'dark',
    View: ({ style, children }: AnyProps) => <div style={flatten(style)}>{children}</div>,
    Text: ({ style, children }: AnyProps) => <span style={flatten(style)}>{children}</span>,
  };
});
vi.mock('@expo/vector-icons/Ionicons', () => ({ default: () => null }));

const { MeasureEmptyState } = await import('./measure-empty-state');
const { translate } = await import('../../i18n/translate');
const { TabBarIcon } = await import('./tab-icon');
const { ACTIVE_TINT, INACTIVE_TINT, TABS } = await import('./tabs');
const { ThemeProvider } = await import('../../ui/theme');
const { darkPalette } = await import('../../ui/tokens');

const rgb = (hex: string): string => {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`;
};

afterEach(cleanup);

function GlyphProbe(props: { name: string; size: number; color: string }) {
  return <span data-testid="glyph" data-name={props.name} data-color={props.color} data-size={String(props.size)} />;
}

describe('app shell renders (#25)', () => {
  it('renders the Measure empty state from the catalogue, which Measure still uses', () => {
    render(<MeasureEmptyState />);
    expect(screen.getByText(translate('en', 'measure.emptyTitle'))).toBeTruthy();
    expect(screen.getByText(translate('en', 'measure.emptyBody'))).toBeTruthy();
  });

  it('paints the empty state with dark theme colours, not platform black (#131)', () => {
    render(
      <ThemeProvider scheme="dark">
        <MeasureEmptyState />
      </ThemeProvider>,
    );
    expect(screen.getByText(translate('en', 'measure.emptyTitle')).style.color).toBe(rgb(darkPalette.foreground));
    expect(screen.getByText(translate('en', 'measure.emptyBody')).style.color).toBe(rgb(darkPalette.mutedForeground));
  });

  it('renders every tab glyph, with the active tint only on the focused tab', () => {
    for (const tab of TABS) {
      const first = render(<TabBarIcon tab={tab} focused size={24} Glyph={GlyphProbe} />);
      const glyph = screen.getByTestId('glyph');
      expect(glyph.getAttribute('data-name')).toBe(tab.icon);
      expect(glyph.getAttribute('data-color')).toBe(ACTIVE_TINT);
      expect(glyph.getAttribute('data-size')).toBe('24');
      first.unmount();

      const second = render(<TabBarIcon tab={tab} focused={false} size={24} Glyph={GlyphProbe} />);
      expect(screen.getByTestId('glyph').getAttribute('data-color')).toBe(INACTIVE_TINT);
      second.unmount();
    }
  });
});
