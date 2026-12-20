/**
 * @vitest-environment jsdom
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

/**
 * react-native's primitives mapped to host elements, the same way
 * `render.test.tsx` does it: jsdom cannot load the native entry.
 */
vi.mock('react-native', () => {
  type AnyProps = Record<string, unknown> & { style?: unknown; children?: unknown };
  // `style` is recorded, not applied: react-native style objects are not DOM
  // styles, and handing one to react-dom throws.
  const box =
    (tag: 'div' | 'span' | 'button') =>
    ({ style, children, ...rest }: AnyProps) => {
      const { accessibilityRole, accessibilityState, testID, onPress, ...domRest } = rest as Record<
        string,
        unknown
      >;
      const Tag = tag;
      return (
        <Tag
          data-style={JSON.stringify(style ?? null)}
          data-testid={testID as string}
          data-role={accessibilityRole as string}
          aria-selected={
            (accessibilityState as { selected?: boolean } | undefined)?.selected
          }
          onClick={onPress as (() => void) | undefined}
          {...(domRest as object)}
        >
          {children as never}
        </Tag>
      );
    };
  return {
    View: box('div'),
    Text: box('span'),
    Pressable: box('button'),
    StyleSheet: { create: (styles: unknown) => styles },
  };
});

const { WorkoutHistorySwitch } = await import('./workout-history-switch');

afterEach(cleanup);

const labels = { workout: 'Workout', history: 'History' };

function renderSwitch(initial?: 'workout' | 'history') {
  return render(
    <>
      <WorkoutHistorySwitch
        labels={labels}
        initial={initial}
        workout={<span>workout-body</span>}
        history={<span>history-body</span>}
      />
    </>,
  );
}

describe('Workout tab segments (issue 153)', () => {
  it('opens on the workout and does not mount history until it is chosen', () => {
    renderSwitch();
    expect(screen.getByText('workout-body')).toBeTruthy();
    expect(screen.queryByText('history-body')).toBeNull();
  });

  it('swaps to history on the segment press and back again', () => {
    renderSwitch();
    fireEvent.click(screen.getByText('History'));
    expect(screen.getByText('history-body')).toBeTruthy();
    expect(screen.queryByText('workout-body')).toBeNull();
    fireEvent.click(screen.getByText('Workout'));
    expect(screen.getByText('workout-body')).toBeTruthy();
    expect(screen.queryByText('history-body')).toBeNull();
  });

  it('bounds both segments to the tab scene instead of sizing to content', () => {
    const { container } = renderSwitch();
    // The switch root and the slot the active segment renders into both carry
    // flex: 1. Without it a ScrollView or a FlatList inside sizes to its
    // content and overflows the scene rather than scrolling within it.
    const styleOf = (el: Element | null) =>
      (JSON.parse(el?.getAttribute('data-style') ?? '{}') ?? {}) as { flex?: number };
    // Segmented is on the class layer (#250): its segments carry flex-1 as a
    // class, the switch root and slot still as a style object. Either form
    // bounds the segment; neither may drop it.
    const flexed = Array.from(container.querySelectorAll('[data-style]')).filter(
      (el) => styleOf(el).flex === 1 || el.classList.contains('flex-1'),
    );
    // The root is the element the tab scene bounds, and the slot is what the
    // active segment renders into. Both, not either.
    expect(styleOf(container.firstElementChild).flex).toBe(1);
    expect(flexed.length).toBeGreaterThanOrEqual(2);
  });

  it('marks the chosen segment selected for assistive tech', () => {
    renderSwitch();
    const segments = () => Array.from(document.querySelectorAll('[data-role="tab"]'));
    expect(segments().map((el) => el.getAttribute('aria-selected'))).toEqual(['true', 'false']);
    fireEvent.click(screen.getByText('History'));
    expect(segments().map((el) => el.getAttribute('aria-selected'))).toEqual(['false', 'true']);
  });
});
