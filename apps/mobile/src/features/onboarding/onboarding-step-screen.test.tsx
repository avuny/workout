/**
 * @vitest-environment jsdom
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

(globalThis as { __DEV__?: boolean }).__DEV__ = false;

/**
 * U6 (issue 109): the three onboarding screens are one component, so these drive the
 * component directly rather than each route. What the routes add is the copy and
 * the destination, and the last one is asserted through its label: the third
 * screen offers "Get Started" and no "Next".
 */
vi.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 24, bottom: 48, left: 0, right: 0 }),
}));
vi.mock('react-native', () => {
  const flatten = (style: unknown): Record<string, unknown> | undefined => {
    if (!style) return undefined;
    if (Array.isArray(style)) return Object.assign({}, ...style.map(flatten));
    return style as Record<string, unknown>;
  };
  return {
    View: ({ style, className, children, testID, accessibilityLabel }: {
      style?: unknown; className?: string; children?: unknown; testID?: string; accessibilityLabel?: string;
    }) => (
      <div
        aria-label={accessibilityLabel}
        className={className}
        data-testid={testID}
        data-style={JSON.stringify(flatten(style))}
      >
        {children as never}
      </div>
    ),
    Text: ({ style, className, children, accessibilityRole }: {
      style?: unknown; className?: string; children?: unknown; accessibilityRole?: string;
    }) => (
      <span className={className} data-style={JSON.stringify(flatten(style))} role={accessibilityRole}>
        {children as never}
      </span>
    ),
    Pressable: ({ onPress, className, style, children, testID, disabled }: {
      onPress?: () => void; className?: string; style?: unknown; children?: unknown; testID?: string; disabled?: boolean;
    }) => (
      <button
        className={className}
        data-testid={testID}
        disabled={disabled}
        onClick={onPress}
        data-style={JSON.stringify(typeof style === 'function' ? (style as (s: { pressed: boolean }) => unknown)({ pressed: false }) : flatten(style))}
      >
        {children as never}
      </button>
    ),
    ActivityIndicator: () => <span data-testid="spinner" />,
    Image: ({ accessibilityLabel }: { accessibilityLabel?: string }) => <span aria-label={accessibilityLabel} data-testid="image" />,
    PanResponder: { create: () => ({ panHandlers: {} }) },
    StyleSheet: { create: (s: unknown) => s },
  };
});

const { OnboardingStepScreen } = await import('./onboarding-step-screen');

const COPY = {
  1: { title: 'Train Your Way', body: 'body one', ctaLabel: 'Next' },
  2: { title: 'Track Every Rep', body: 'body two', ctaLabel: 'Next' },
  3: { title: 'See Your Progress', body: 'body three', ctaLabel: 'Get Started' },
} as const;

afterEach(() => cleanup());

describe('the onboarding screens (issue 109)', () => {
  it('shows the title, the body and one action per screen', () => {
    render(<OnboardingStepScreen {...COPY[1]} onBack={vi.fn()} onNext={vi.fn()} onSkip={vi.fn()} step={1} />);
    expect(screen.getByText('Train Your Way')).toBeDefined();
    expect(screen.getByText('body one')).toBeDefined();
    expect(screen.getByText('Next')).toBeDefined();
    expect(screen.getByText('Skip')).toBeDefined();
  });

  it('draws three dots and marks exactly the current one', () => {
    render(<OnboardingStepScreen {...COPY[2]} onBack={vi.fn()} onNext={vi.fn()} onSkip={vi.fn()} step={2} />);
    expect(screen.getByTestId('onboarding-dots').children.length).toBe(3);
    expect(screen.getAllByTestId('onboarding-dot-active').length).toBe(1);
    expect(screen.getByLabelText('Step 2 of 3, current')).toBeDefined();
    expect(screen.getByLabelText('Step 1 of 3')).toBeDefined();
  });

  it('advances when the action is pressed', () => {
    const onNext = vi.fn();
    render(<OnboardingStepScreen {...COPY[1]} onBack={vi.fn()} onNext={onNext} onSkip={vi.fn()} step={1} />);
    fireEvent.click(screen.getByTestId('onboarding-next-1'));
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it('leaves when Skip is pressed', () => {
    const onSkip = vi.fn();
    render(<OnboardingStepScreen {...COPY[1]} onBack={vi.fn()} onNext={vi.fn()} onSkip={onSkip} step={1} />);
    fireEvent.click(screen.getByTestId('onboarding-skip-1'));
    expect(onSkip).toHaveBeenCalledTimes(1);
  });

  it('ends with Get Started and no Next on the third screen', () => {
    render(<OnboardingStepScreen {...COPY[3]} onBack={vi.fn()} onNext={vi.fn()} onSkip={vi.fn()} step={3} />);
    expect(screen.getByText('Get Started')).toBeDefined();
    expect(screen.queryByText('Next')).toBeNull();
    expect(screen.getByLabelText('Step 3 of 3, current')).toBeDefined();
  });

  it('holds the section 11 hierarchy and a reachable Skip (issue 109 audit)', () => {
    const { container } = render(
      <OnboardingStepScreen {...COPY[1]} onBack={vi.fn()} onNext={vi.fn()} onSkip={vi.fn()} step={1} />,
    );
    // Title reads the onboardingTitle role (28/800, line height 34), not a
    // raw size typed in the screen.
    const title = screen.getByText('Train Your Way');
    const titleStyle = JSON.parse(title.dataset.style as string);
    expect(titleStyle.fontSize).toBe(28);
    expect(titleStyle.fontWeight).toBe('800');
    expect(titleStyle.lineHeight).toBe(34);
    // Skip stays a demoted text link but keeps a 44pt touch target.
    const skip = screen.getByTestId('onboarding-skip-1');
    const skipStyle = JSON.parse(skip.dataset.style as string);
    expect(skipStyle.minHeight).toBe(44);
    // Bottom-anchored actions clear the navigation bar: the root pads the
    // safe-area bottom inset (48 in the mock) plus the screen spacing (24),
    // so Skip is not clipped under the nav bar as the captures showed.
    const rootStyle = JSON.parse((container.firstElementChild as HTMLElement).dataset.style as string);
    expect(rootStyle.paddingBottom).toBe(72);
  });

  it('renders the illustration panel with no artwork in it', () => {
    // The assets are not in the repo and the brief says not to invent them, so
    // the card is the panel and nothing else. If someone drops a placeholder
    // image in later without the real asset, this fails.
    render(<OnboardingStepScreen {...COPY[1]} onBack={vi.fn()} onNext={vi.fn()} onSkip={vi.fn()} step={1} />);
    const panel = screen.getByTestId('onboarding-illustration-1');
    const style = JSON.parse(panel.dataset.style as string);
    expect(style.aspectRatio).toBeCloseTo(4 / 3, 5);
    expect(style.borderRadius).toBe(20);
    expect(panel.querySelector('[data-testid="image"]')).toBeNull();
  });
});
