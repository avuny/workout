/**
 * @vitest-environment jsdom
 */
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

/**
 * Component-level evidence for #25: the repo has no device or emulator, so the
 * screens are rendered here with react-native's primitives mapped to plain
 * host elements. This proves what the components render and how the glyph is
 * tinted; it does not prove native layout, gestures or tab-state preservation.
 * The empty copy the History and Workout routes actually render is asserted in
 * `route-empty-states.test.ts`, since those tabs no longer use the app-shell
 * placeholders.
 */
vi.mock('react-native', () => ({
  View: 'div',
  Text: 'span',
  StyleSheet: { create: (styles: unknown) => styles },
}));
vi.mock('@expo/vector-icons/Ionicons', () => ({ default: () => null }));

const { EmptyState } = await import('./empty-state');
const { EMPTY_STATES } = await import('./empty-state-copy');
const { TabBarIcon } = await import('./tab-icon');
const { ACTIVE_TINT, INACTIVE_TINT, TABS } = await import('./tabs');

function GlyphProbe(props: { name: string; size: number; color: string }) {
  return <span data-testid="glyph" data-name={props.name} data-color={props.color} data-size={String(props.size)} />;
}

describe('app shell renders (#25)', () => {
  it('renders the app-shell empty state component, which Measure still uses', () => {
    for (const key of ['history', 'workout', 'measure'] as const) {
      const { unmount } = render(<EmptyState copy={EMPTY_STATES[key]} />);
      expect(screen.getByText(EMPTY_STATES[key].title)).toBeTruthy();
      expect(screen.getByText(EMPTY_STATES[key].body)).toBeTruthy();
      unmount();
    }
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
