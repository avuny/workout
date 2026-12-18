/**
 * @vitest-environment jsdom
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

(globalThis as { __DEV__?: boolean }).__DEV__ = false;

/**
 * #211: switching Log In / Sign Up must swap a segment in place, the way
 * Workout / History do, not push a route. The defect this pins: both screens
 * called `router.push` from the segmented control, so every toggle grew the
 * navigation stack and back walked through each switch instead of leaving
 * auth. These assertions are about the switch itself - the navigation calls
 * it makes (none) and the chrome it keeps mounted - not about either form
 * rendering, which the per-screen suites already cover.
 */
const h = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
}));

vi.mock('expo-router', () => ({
  useRouter: () => ({ push: h.push, replace: h.replace }),
}));
vi.mock('react-native', () => {
  const flatten = (style: unknown): Record<string, unknown> | undefined => {
    if (!style) return undefined;
    if (Array.isArray(style)) return Object.assign({}, ...style.map(flatten));
    return style as Record<string, unknown>;
  };
  return {
    ScrollView: ({ children, testID }: { children?: unknown; testID?: string }) => (
      <div data-testid={testID}>{children as never}</div>
    ),
    View: ({ style, className, children, testID, ...rest }: { style?: unknown; className?: string; children?: unknown; testID?: string }) => (
      <div className={className} data-testid={testID} data-style={JSON.stringify(flatten(style))} {...(rest as object)}>
        {children as never}
      </div>
    ),
    Text: ({ style, className, children, accessibilityRole, ...rest }: { style?: unknown; className?: string; children?: unknown; accessibilityRole?: string }) => (
      <span className={className} role={accessibilityRole} data-style={JSON.stringify(flatten(style))} {...(rest as object)}>
        {children as never}
      </span>
    ),
    Image: ({ accessibilityLabel }: { accessibilityLabel?: string }) => <span aria-label={accessibilityLabel} />,
    ActivityIndicator: () => <span data-testid="spinner" />,
    TextInput: ({ accessibilityLabel, onChangeText, value, placeholder, testID }: { accessibilityLabel?: string; onChangeText?: (text: string) => void; value?: string; placeholder?: string; testID?: string }) => (
      <input aria-label={accessibilityLabel} data-testid={testID} onChange={(event) => onChangeText?.(event.target.value)} placeholder={placeholder} value={value ?? ''} />
    ),
    Pressable: ({ onPress, disabled, children, accessibilityState, accessibilityRole, accessibilityLabel, testID, style }: { onPress?: () => void; disabled?: boolean; children?: unknown; accessibilityState?: unknown; accessibilityRole?: string; accessibilityLabel?: string; testID?: string; style?: unknown }) => (
      <button
        data-testid={testID}
        data-style={JSON.stringify(typeof style === 'function' ? (style as (s: { pressed: boolean }) => unknown)({ pressed: false }) : flatten(style))}
        data-state={JSON.stringify(accessibilityState)}
        data-role={accessibilityRole}
        aria-label={accessibilityLabel}
        disabled={disabled}
        onClick={disabled ? undefined : onPress}
      >
        {children as never}
      </button>
    ),
    StyleSheet: { create: (styles: unknown) => styles },
  };
});
vi.mock('../lib/session', () => ({
  expoSecureTokenStore: vi.fn(async () => ({ get: async () => 'token-1' })),
  persistSession: vi.fn(async () => undefined),
}));
vi.mock('../lib/guest', () => ({
  expoGuestStore: vi.fn(async () => ({})),
  startGuestSession: vi.fn(async () => undefined),
}));
vi.mock('../api/sign-in', () => ({ signInWithEmail: vi.fn() }));
vi.mock('../api/register', () => ({ registerWithEmail: vi.fn() }));
vi.mock('../api/claim', () => ({ claimPendingGuestData: vi.fn(async () => undefined) }));
vi.mock('../lib/guest-rows', () => ({ loadGuestOwnedRows: vi.fn(), ownClaimedRows: vi.fn() }));
vi.mock('../lib/saved-accounts', () => ({
  accountLabel: (account: { email: string }) => account.email,
  forgetAccount: vi.fn(async () => undefined),
  listSavedAccounts: vi.fn(async () => []),
  prefillIdentifier: (account: { email: string }) => account.email,
  rememberAccount: vi.fn(async () => undefined),
}));

const { default: SignInScreen } = await import('./sign-in-screen');
const { default: SignUpScreen } = await import('./sign-up-screen');

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('auth segment swap (#211)', () => {
  it('swaps Log In to Sign Up in place: no route push, sign-up form appears', () => {
    render(<SignInScreen />);
    expect(screen.getByLabelText('Email or Username')).toBeDefined();
    fireEvent.click(screen.getByText('Sign Up'));
    expect(screen.getByLabelText('Email address')).toBeDefined();
    expect(screen.getByLabelText('Username')).toBeDefined();
    expect(h.push).not.toHaveBeenCalled();
    expect(h.replace).not.toHaveBeenCalled();
  });

  it('keeps the hero and segmented chrome mounted across the swap', () => {
    render(<SignInScreen />);
    const segmentsBefore = screen.getByTestId('login-segments');
    const heroBefore = screen.getByTestId('login-hero');
    fireEvent.click(screen.getByText('Sign Up'));
    // Same DOM nodes, new testIDs: the chrome did not re-enter, only the
    // sheet body below it changed.
    expect(screen.getByTestId('signup-segments')).toBe(segmentsBefore);
    expect(screen.getByTestId('signup-hero')).toBe(heroBefore);
  });

  it('five toggles add nothing to the stack, so one back leaves auth', () => {
    render(<SignInScreen />);
    // The stack as the router sees it: every push is one more screen back
    // would have to walk through. Five toggles must record zero.
    for (const label of ['Sign Up', 'Log In', 'Sign Up', 'Log In', 'Sign Up']) {
      fireEvent.click(screen.getByText(label));
    }
    expect(screen.getByLabelText('Email address')).toBeDefined();
    expect(h.push).not.toHaveBeenCalled();
    expect(h.replace).not.toHaveBeenCalled();
  });

  it('the /sign-up deep link still lands on the sign-up state, and swaps back without a push', () => {
    render(<SignUpScreen />);
    expect(screen.getByLabelText('Email address')).toBeDefined();
    fireEvent.click(screen.getByText('Log In'));
    expect(screen.getByLabelText('Email or Username')).toBeDefined();
    expect(h.push).not.toHaveBeenCalled();
    expect(h.replace).not.toHaveBeenCalled();
  });
});
