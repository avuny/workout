/**
 * @vitest-environment jsdom
 */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

(globalThis as { __DEV__?: boolean }).__DEV__ = false;

/**
 * The react-native-reusables Log In spike. The point of these assertions is
 * that the rebuild is a change of composition, not of behaviour: the same
 * routes, the same sign-in call, the same guest path, the same provider
 * answer. The current screen keeps its own tests, untouched.
 */
const h = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
  signIn: vi.fn(),
  persist: vi.fn(),
  guest: vi.fn(),
  startGuest: vi.fn(),
}));

vi.mock('expo-router', () => ({
  useRouter: () => ({ push: h.push, replace: h.replace }),
}));

vi.mock('react-native', () => {
  return {
    Platform: { OS: 'ios', select: (options: Record<string, unknown>) => options.ios ?? options.native ?? options.default },
    View: ({ children, testID, className, ...rest }: { children?: unknown; testID?: string; className?: string }) => (
      <div data-testid={testID} className={className} {...(rest as object)}>
        {children as never}
      </div>
    ),
    ScrollView: ({ children, testID }: { children?: unknown; testID?: string }) => (
      <div data-testid={testID}>{children as never}</div>
    ),
    Text: ({
      children,
      className,
      accessibilityRole,
      testID,
      onPress,
    }: {
      children?: unknown;
      className?: string;
      accessibilityRole?: string;
      testID?: string;
      onPress?: () => void;
    }) => (
      // onPress is here because "Forgot Password?" is a text link, as the
      // mockup draws it, not a button.
      <span className={className} role={accessibilityRole} data-testid={testID} onClick={onPress}>
        {children as never}
      </span>
    ),
    TextInput: ({
      accessibilityLabel,
      onChangeText,
      value,
      placeholder,
      testID,
    }: {
      accessibilityLabel?: string;
      onChangeText?: (text: string) => void;
      value?: string;
      placeholder?: string;
      testID?: string;
    }) => (
      <input
        aria-label={accessibilityLabel}
        data-testid={testID}
        onChange={(event) => onChangeText?.(event.target.value)}
        placeholder={placeholder}
        value={value ?? ''}
      />
    ),
    Pressable: ({
      onPress,
      disabled,
      children,
      testID,
      accessibilityLabel,
    }: {
      onPress?: () => void;
      disabled?: boolean;
      children?: unknown;
      testID?: string;
      accessibilityLabel?: string;
    }) => (
      <button
        data-testid={testID}
        aria-label={accessibilityLabel}
        disabled={disabled}
        onClick={disabled ? undefined : onPress}
      >
        {children as never}
      </button>
    ),
    // The band is HeroBand, unchanged from the current screen, and it renders
    // the brand mark as an Image.
    Image: ({ accessibilityLabel }: { accessibilityLabel?: string }) => <span aria-label={accessibilityLabel} />,
    StyleSheet: { create: (styles: unknown) => styles },
  };
});

vi.mock('../lib/session', () => ({
  expoSecureTokenStore: vi.fn(async () => ({ get: async () => 'token-1' })),
  persistSession: h.persist,
}));
vi.mock('../lib/guest', () => ({
  expoGuestStore: h.guest,
  startGuestSession: h.startGuest,
}));
vi.mock('../api/sign-in', () => ({ signInWithEmail: h.signIn }));
vi.mock('../lib/saved-accounts', () => ({
  accountLabel: (account: { email: string }) => account.email,
  forgetAccount: vi.fn(async () => undefined),
  listSavedAccounts: vi.fn(async () => []),
  prefillIdentifier: (account: { email: string }) => account.email,
  rememberAccount: vi.fn(async () => undefined),
}));

const { default: SignInRnrScreen } = await import('./sign-in-rnr-screen');

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('sign-in screen on react-native-reusables', () => {
  it('draws the same content as the current screen', () => {
    render(<SignInRnrScreen />);
    expect(screen.getByText('Welcome Back')).toBeDefined();
    expect(screen.getByText('Continue your journey. Get stronger every day.')).toBeDefined();
    expect(screen.getByText('Log In')).toBeDefined();
    expect(screen.getByText('Sign Up')).toBeDefined();
    expect(screen.getByLabelText('Email or Username')).toBeDefined();
    expect(screen.getByLabelText('Password')).toBeDefined();
    expect(screen.getByText('Remember me')).toBeDefined();
    expect(screen.getByText('Or continue with')).toBeDefined();
    expect(screen.getByText('Google')).toBeDefined();
    expect(screen.getByText('Apple')).toBeDefined();
    expect(screen.getByText('Continue Without an Account')).toBeDefined();
  });

  it('pushes /forgot-password and /sign-up from the same places', () => {
    render(<SignInRnrScreen />);
    fireEvent.click(screen.getByText('Forgot Password?'));
    expect(h.push).toHaveBeenCalledWith('/forgot-password');
    fireEvent.click(screen.getByText('Sign Up'));
    expect(h.push).toHaveBeenCalledWith('/sign-up');
  });

  it('answers instead of doing nothing when a provider button is pressed', () => {
    render(<SignInRnrScreen />);
    fireEvent.click(screen.getByText('Google'));
    expect(screen.getByRole('alert').textContent).toContain('Google sign-in is not available yet');
    fireEvent.click(screen.getByText('Apple'));
    expect(screen.getByRole('alert').textContent).toContain('Apple sign-in is not available yet');
    expect(h.replace).not.toHaveBeenCalled();
  });

  it('signs in with the typed identifier and password and lands on the workout tab', async () => {
    h.signIn.mockResolvedValue({
      ok: true,
      data: { user: { id: 'u1', email: 'alex@avuny.fit', username: 'alex_lifts' } },
    });
    render(<SignInRnrScreen />);
    fireEvent.change(screen.getByLabelText('Email or Username'), { target: { value: 'alex@avuny.fit' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'hunter2hunter2' } });
    fireEvent.click(screen.getByText('Sign In'));
    await waitFor(() => expect(h.signIn).toHaveBeenCalledWith('alex@avuny.fit', 'hunter2hunter2'));
    await waitFor(() => expect(h.replace).toHaveBeenCalledWith('/(tabs)/workout'));
  });

  it('shows the failure message and stays put when sign-in is rejected', async () => {
    h.signIn.mockResolvedValue({ ok: false, message: 'Wrong email or password.' });
    render(<SignInRnrScreen />);
    fireEvent.change(screen.getByLabelText('Email or Username'), { target: { value: 'alex@avuny.fit' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'nope' } });
    fireEvent.click(screen.getByText('Sign In'));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Wrong email or password.'));
    expect(h.replace).not.toHaveBeenCalled();
  });

  it('starts a guest session from Continue Without an Account', async () => {
    render(<SignInRnrScreen />);
    fireEvent.click(screen.getByText('Continue Without an Account'));
    await waitFor(() => expect(h.startGuest).toHaveBeenCalled());
    await waitFor(() => expect(h.replace).toHaveBeenCalledWith('/(tabs)/workout'));
  });
});
