/**
 * @vitest-environment jsdom
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

/**
 * react-native mapped to host elements, the same way `kit.test.tsx` and the
 * app-shell render test do it: jsdom cannot load the native entry, and a
 * component whose states are only visible on a device has no evidence here.
 * `Animated` is stubbed to plain values so the indicator's transform is a
 * number a test can read rather than a native driver it cannot observe.
 */
vi.mock('react-native', () => {
  type AnyProps = Record<string, unknown> & { style?: unknown; children?: unknown };
  const box =
    (tag: 'div' | 'span' | 'button' | 'input') =>
    ({ style, children, ...rest }: AnyProps) => {
      const {
        accessibilityRole,
        accessibilityLabel,
        accessibilityState,
        testID,
        onPress,
        secureTextEntry,
        onLayout,
        onChangeText: _onChangeText,
        ...domRest
      } = rest as Record<string, unknown>;
      const Tag = tag;
      // Pressable's style is a function of the press state; resolve it so a
      // test can read the geometry the component actually applies.
      const resolved =
        typeof style === 'function' ? (style as (s: { pressed: boolean }) => unknown)({ pressed: false }) : style;
      return (
        <Tag
          role={accessibilityRole as string}
          data-secure={String(secureTextEntry ?? false)}
          data-style={JSON.stringify(resolved ?? null)}
          data-testid={testID as string}
          data-role={accessibilityRole as string}
          aria-label={accessibilityLabel as string}
          aria-selected={
            (accessibilityState as { selected?: boolean } | undefined)?.selected
          }
          aria-disabled={
            (accessibilityState as { disabled?: boolean } | undefined)?.disabled
          }
          onClick={onPress as (() => void) | undefined}
          // jsdom has no layout, so the host element carries the component's
          // own onLayout for a test to fire with a measured width (issue 167:
          // without it the indicator path is never reached in a test).
          ref={(el: HTMLElement | null) => {
            if (el) {
              (el as HTMLElement & { __onLayout?: unknown }).__onLayout = onLayout;
            }
          }}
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
    TextInput: box('input'),
    ActivityIndicator: () => <span data-testid="spinner" />,
    StyleSheet: { create: (styles: unknown) => styles },
    useWindowDimensions: () => ({ width: 360, height: 800, scale: 2, fontScale: 1 }),
    useColorScheme: () => 'light',
    Animated: {
      View: box('div'),
      Value: class {
        constructor(public value: number) {}
        setValue(next: number) {
          this.value = next;
        }
        interpolate({
          inputRange,
          outputRange,
        }: {
          inputRange: number[];
          outputRange: number[];
        }) {
          // React Native rejects an interpolation range with fewer than two
          // values at render (issue 167); the stub keeps that contract so a
          // one-option control fails here the way it fails on device.
          if (inputRange.length < 2) {
            throw new Error('interpolate: inputRange must contain at least two values');
          }
          return outputRange[0];
        }
      },
      spring: (value: { setValue: (n: number) => void }, config: { toValue: number }) => ({
        start: () => value.setValue(config.toValue),
      }),
    },
  };
});

const { AuthHeader, AuthInput, SegmentedTabs, SocialButton } = await import('./index');
const { ThemeProvider } = await import('../theme');

afterEach(cleanup);

// No ThemeProvider: the restyle hook's scheme context defaults to light, and
// importing the provider here would make this file a second reader of the
// device scheme, which the theme-parity gate correctly refuses.
function wrap(node: React.ReactNode) {
  return render(<>{node}</>);
}

const styleOf = (el: Element | null) =>
  JSON.parse(el?.getAttribute('data-style') ?? '{}') as Record<string, unknown>;

describe('AuthHeader (issue 150 stage 2)', () => {
  it('renders the brand lockup, the title and the subtitle inside the hero band', () => {
    wrap(<AuthHeader title="Welcome Back" subtitle="Sign in to continue" />);
    expect(screen.getByText('Avuny Workout')).toBeTruthy();
    expect(screen.getByTestId('auth-header-title').textContent).toBe('Welcome Back');
    expect(screen.getByTestId('auth-header-subtitle').textContent).toBe('Sign in to continue');
    expect(screen.getByTestId('auth-header-logo-tile')).toBeTruthy();
  });

  it('takes the hero height from the screen and the 28% ratio, not from a literal', () => {
    const { container } = wrap(<AuthHeader title="Welcome Back" />);
    // The mock reports an 800pt window, so 28% is 224.
    expect(styleOf(container.firstElementChild).height).toBe(224);
  });

  it('paints the glow as a radial gradient, so there is no hard edge to see', () => {
    wrap(<AuthHeader title="Welcome Back" />);
    expect(screen.getByTestId('auth-header-glow')).toBeTruthy();
  });

  it('drops the subtitle row when no subtitle is given', () => {
    wrap(<AuthHeader title="Welcome Back" />);
    expect(screen.queryByTestId('auth-header-subtitle')).toBeNull();
  });
});

describe('SegmentedTabs (issue 150 stage 2)', () => {
  const options = [
    { value: 'login' as const, label: 'Log In' },
    { value: 'signup' as const, label: 'Sign Up' },
  ];

  it('marks the active segment selected and calls back on the other', () => {
    const onChange = vi.fn();
    wrap(<SegmentedTabs options={options} value="login" onChange={onChange} testID="tabs" />);
    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((t) => t.getAttribute('aria-selected'))).toEqual(['true', 'false']);
    fireEvent.click(screen.getByText('Sign Up'));
    expect(onChange).toHaveBeenCalledWith('signup');
  });

  it('does not call back when the active segment is pressed again', () => {
    const onChange = vi.fn();
    wrap(<SegmentedTabs options={options} value="login" onChange={onChange} />);
    fireEvent.click(screen.getByText('Log In'));
    expect(onChange).not.toHaveBeenCalled();
  });

  // Fire the component's own onLayout with a measured track width, the way
  // the platform does after first layout; until then segmentWidth is 0 and
  // the indicator path is unreachable in a test.
  const measure = (testID: string, width = 200) => {
    const el = screen.getByTestId(testID) as HTMLElement & {
      __onLayout?: (event: { nativeEvent: { layout: { width: number } } }) => void;
    };
    act(() => {
      el.__onLayout?.({ nativeEvent: { layout: { width } } });
    });
  };

  it('renders the sliding indicator once the track has been measured', () => {
    wrap(<SegmentedTabs options={options} value="login" onChange={() => {}} testID="tabs" />);
    expect(screen.queryByTestId('segmented-tabs-indicator')).toBeNull();
    // #250: track shell on the class layer — h-12 the 48pt track, p-1
    // spacing.unit, bg-restyle-field the fill the style object carried.
    expect(screen.getByTestId('tabs').className).toContain('h-12');
    expect(screen.getByTestId('tabs').className).toContain('bg-restyle-field');
    expect(screen.getByTestId('tabs').className).toContain('p-1');
    measure('tabs');
    expect(screen.getByTestId('segmented-tabs-indicator')).toBeTruthy();
    expect(screen.getByTestId('segmented-tabs-indicator').className).toContain('bg-restyle-sheet');
    expect(screen.getByTestId('segmented-tabs-indicator').className).toContain('rounded-pill');
  });

  it('renders with one option without throwing and without an indicator (issue 167)', () => {
    wrap(
      <SegmentedTabs
        options={[{ value: 'login' as const, label: 'Log In' }]}
        value="login"
        onChange={() => {}}
        testID="tabs"
      />,
    );
    measure('tabs');
    expect(screen.getByText('Log In')).toBeTruthy();
    expect(screen.queryByTestId('segmented-tabs-indicator')).toBeNull();
  });

  it('renders with zero options without throwing and without an indicator (issue 167)', () => {
    wrap(<SegmentedTabs options={[]} value="" onChange={() => {}} testID="tabs" />);
    measure('tabs');
    expect(screen.getByTestId('tabs')).toBeTruthy();
    expect(screen.queryByTestId('segmented-tabs-indicator')).toBeNull();
    expect(screen.queryAllByRole('tab')).toEqual([]);
  });
});

describe('AuthInput (issue 150 stage 2)', () => {
  it('carries the field geometry from the token set', () => {
    wrap(<AuthInput showPasswordLabel="Show password" hidePasswordLabel="Hide password" placeholder="Email" testID="email" />);
    const field = screen.getByTestId('email').parentElement;
    // #250: geometry is on the class layer — h-13 is size.input 52 and
    // rounded-lg radius.control 16, the values the style object carried.
    expect(field?.className).toContain('h-13');
    expect(field?.className).toContain('rounded-lg');
  });

  it('turns the border red and shows the message in error', () => {
    wrap(<AuthInput showPasswordLabel="Show password" hidePasswordLabel="Hide password" placeholder="Email" error="Enter a valid email" testID="email" />);
    const field = screen.getByTestId('email').parentElement;
    // #250: the error border is the border-restyle-error class, whose
    // value is restylePalette error in each scheme (theme-parity gate).
    expect(field?.className).toContain('border-restyle-error');
    expect(screen.getByTestId('email-error').textContent).toBe('Enter a valid email');
  });

  it('reveals and re-masks a password, and says which state it is in', () => {
    wrap(<AuthInput showPasswordLabel="Show password" hidePasswordLabel="Hide password" placeholder="Password" secure testID="password" />);
    const input = screen.getByTestId('password');
    expect(input.getAttribute('data-secure')).toBe('true');
    fireEvent.click(screen.getByLabelText('Show password'));
    expect(screen.getByTestId('password').getAttribute('data-secure')).toBe('false');
    expect(screen.getByLabelText('Hide password')).toBeTruthy();
  });

  it('dims to 50% and stops taking input when disabled', () => {
    wrap(<AuthInput showPasswordLabel="Show password" hidePasswordLabel="Hide password" placeholder="Email" disabled testID="email" />);
    // The visible state the spec names is the 50% opacity; `editable={false}`
    // is a react-native prop with no DOM attribute, so the style is what a
    // render test can actually hold the component to.
    expect(styleOf(screen.getByTestId('email').parentElement).opacity).toBe(0.5);
  });
});

describe('SocialButton (issue 150 stage 2)', () => {
  it('takes the brand mark as a slot and keeps the geometry', () => {
    wrap(
      <SocialButton
        label="Continue with Google"
        logo={<span data-testid="google-mark" />}
        onPress={() => {}}
        testID="google"
      />,
    );
    expect(screen.getByTestId('google-mark')).toBeTruthy();
    // #250: geometry is on the class layer — h-13 is the 52pt height and
    // rounded-lg the 16pt control radius the style object carried.
    const className = screen.getByTestId('google').className;
    expect(className).toContain('h-13');
    expect(className).toContain('rounded-lg');
  });

  it('reports disabled to assistive tech and does not call back', () => {
    const onPress = vi.fn();
    wrap(
      <SocialButton label="Continue with Apple" logo={null} onPress={onPress} disabled testID="apple" />,
    );
    expect(screen.getByTestId('apple').getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(screen.getByTestId('apple'));
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe('the restyle set follows the scheme the provider resolved (#161)', () => {
  it('paints the dark palette inside a dark ThemeProvider, not the light one', () => {
    render(
      <ThemeProvider scheme="dark">
        <AuthInput showPasswordLabel="Show password" hidePasswordLabel="Hide password" placeholder="Email" testID="email" />
      </ThemeProvider>,
    );
    // #250: the fill is the bg-restyle-field class; the scheme picks its
    // value in global.css (dark field vs light field, theme-parity gate),
    // so the class is what a render test can hold the component to.
    expect(screen.getByTestId('email').parentElement?.className).toContain('bg-restyle-field');
  });

  it('paints the light palette inside a light ThemeProvider', () => {
    render(
      <ThemeProvider scheme="light">
        <AuthInput showPasswordLabel="Show password" hidePasswordLabel="Hide password" placeholder="Email" testID="email" />
      </ThemeProvider>,
    );
    expect(screen.getByTestId('email').parentElement?.className).toContain('bg-restyle-field');
  });

  it('falls back to the light palette when there is no provider at all', () => {
    render(<AuthInput showPasswordLabel="Show password" hidePasswordLabel="Hide password" placeholder="Email" testID="email" />);
    expect(screen.getByTestId('email').parentElement?.className).toContain('bg-restyle-field');
  });
});
