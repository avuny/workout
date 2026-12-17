/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => ({
  View: ({ children, testID, style }: { children?: unknown; testID?: string; style?: unknown }) => (
    <div data-testid={testID} data-style={JSON.stringify(style)}>
      {children as never}
    </div>
  ),
}));

const ready = { value: false };
vi.mock('./fonts', () => ({ useAppFonts: () => ({ ready: ready.value, error: null }) }));
vi.mock('./theme', () => ({
  useTheme: () => ({ color: { background: '#FAFAF8' } }),
}));

const { FontGate } = await import('./font-gate');

afterEach(() => cleanup());

describe('FontGate (issue 150)', () => {
  it('holds the first render until the fonts are registered', () => {
    ready.value = false;
    render(
      <FontGate>
        <span>Welcome Back</span>
      </FontGate>,
    );
    expect(screen.queryByText('Welcome Back')).toBeNull();
    // The placeholder is the theme's background, not a white flash in dark mode.
    expect(screen.getByTestId('font-gate').dataset.style).toContain('#FAFAF8');
  });

  it('renders the screen once they are', () => {
    ready.value = true;
    render(
      <FontGate>
        <span>Welcome Back</span>
      </FontGate>,
    );
    expect(screen.getByText('Welcome Back')).toBeDefined();
    expect(screen.queryByTestId('font-gate')).toBeNull();
  });
});
