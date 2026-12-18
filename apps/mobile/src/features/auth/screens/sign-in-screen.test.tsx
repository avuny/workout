/**
 * @vitest-environment jsdom
 */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

(globalThis as { __DEV__?: boolean }).__DEV__ = false;

/**
 * #105: the Log In screen, rebuilt to Khaled's mockup (image-e265246a.jpg) on
 * the design kit. #45 criterion 1 still holds underneath it: the Forgot
 * Password entry must push the forgot-password route, so that assertion stays
 * and is now joined by the structure the mockup draws and the two behaviours
 * that are decisions rather than design - Remember me unchecked while the
 * session persists (#104), and the provider buttons answering instead of doing
 * nothing while no provider flow exists (#4, #5).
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
  // A flat style object, because the app's Text/View merge className-derived
  // style with the style prop into an array, and react-dom cannot set an array
  // as a style attribute.
  const flatten = (style: unknown): Record<string, unknown> | undefined => {
    if (!style) return undefined;
    if (Array.isArray(style)) return Object.assign({}, ...style.map(flatten));
    return style as Record<string, unknown>;
  };
  return {
    ScrollView: ({ children, contentContainerStyle, testID }: { children?: unknown; contentContainerStyle?: unknown; testID?: string }) => (
      <div data-testid={testID} data-style={JSON.stringify(contentContainerStyle)}>
        {children as never}
      </div>
    ),
    View: ({ style, className, children, ...rest }: { style?: unknown; className?: string; children?: unknown }) => (
      <div className={className} data-style={JSON.stringify(flatten(style))} {...(rest as object)}>
        {children as never}
      </div>
    ),
    Text: ({
      style,
      className,
      children,
      accessibilityRole,
      ...rest
    }: {
      style?: unknown;
      className?: string;
      children?: unknown;
      accessibilityRole?: string;
    }) => (
      <span
        className={className}
        role={accessibilityRole}
        data-style={JSON.stringify(flatten(style))}
        {...(rest as object)}
      >
        {children as never}
      </span>
    ),
    Image: ({ accessibilityLabel }: { accessibilityLabel?: string }) => (
      <span aria-label={accessibilityLabel} />
    ),
    ActivityIndicator: () => <span data-testid="spinner" />,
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
      accessibilityState,
      accessibilityRole,
      accessibilityLabel,
      testID,
      style,
    }: {
      onPress?: () => void;
      disabled?: boolean;
      children?: unknown;
      accessibilityState?: unknown;
      accessibilityRole?: string;
      accessibilityLabel?: string;
      testID?: string;
      style?: unknown;
    }) => (
      <button
        data-testid={testID}
        data-style={JSON.stringify(
          typeof style === 'function'
            ? (style as (s: { pressed: boolean }) => unknown)({ pressed: false })
            : flatten(style),
        )}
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
  persistSession: h.persist,
}));
vi.mock('../lib/guest', () => ({
  expoGuestStore: h.guest,
  startGuestSession: h.startGuest,
}));
vi.mock('../api/sign-in', () => ({ signInWithEmail: h.signIn }));
vi.mock('../api/register', () => ({ registerWithEmail: vi.fn() }));
vi.mock('../api/claim', () => ({ claimPendingGuestData: vi.fn(async () => undefined) }));
vi.mock('../lib/guest-rows', () => ({ loadGuestOwnedRows: vi.fn(), ownClaimedRows: vi.fn() }));
const savedAccounts = vi.hoisted(() => ({
  list: vi.fn(async () => [] as { userId: string; email: string }[]),
  forget: vi.fn(async () => undefined),
}));

vi.mock('../lib/saved-accounts', () => ({
  accountLabel: (account: { email: string }) => account.email,
  forgetAccount: savedAccounts.forget,
  listSavedAccounts: savedAccounts.list,
  prefillIdentifier: (account: { email: string }) => account.email,
  rememberAccount: vi.fn(async () => undefined),
}));

const { default: SignInScreen } = await import('./sign-in-screen');

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('sign-in screen (#105)', () => {
  it('pushes /forgot-password when "Forgot Password?" is pressed (#45 criterion 1)', () => {
    render(<SignInScreen />);
    fireEvent.click(screen.getByText('Forgot Password?'));
    expect(h.push).toHaveBeenCalledWith('/forgot-password');
  });

  it('renders the structure the mockup draws, in order', () => {
    render(<SignInScreen />);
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

  it('leaves Remember me unchecked, as drawn, and lets it toggle (#104)', () => {
    render(<SignInScreen />);
    const box = screen.getByLabelText('Remember me');
    expect(box.dataset.state).toContain('"checked":false');
    fireEvent.click(box);
    expect(screen.getByLabelText('Remember me').dataset.state).toContain('"checked":true');
  });

  it('answers instead of doing nothing when a provider button is pressed (#4, #5)', () => {
    render(<SignInScreen />);
    fireEvent.click(screen.getByText('Google'));
    expect(screen.getByRole('alert').textContent).toContain('Google sign-in is not available yet');
    fireEvent.click(screen.getByText('Apple'));
    expect(screen.getByRole('alert').textContent).toContain('Apple sign-in is not available yet');
    expect(h.replace).not.toHaveBeenCalled();
  });

  it('shows a chip per stored account, prefills from it, and removes it for good', async () => {
    savedAccounts.list.mockResolvedValue([{ userId: 'u1', email: 'alex@avuny.fit' }]);
    render(<SignInScreen />);
    const chip = await screen.findByLabelText('Use alex@avuny.fit');
    fireEvent.click(chip);
    expect((screen.getByLabelText('Email or Username') as HTMLInputElement).value).toBe('alex@avuny.fit');
    savedAccounts.list.mockResolvedValue([]);
    fireEvent.click(screen.getByLabelText('Remove alex@avuny.fit'));
    await waitFor(() => expect(savedAccounts.forget).toHaveBeenCalledWith('u1'));
    await waitFor(() => expect(screen.queryByLabelText('Use alex@avuny.fit')).toBeNull());
  });

  it('collapses the chip row when no account is stored', async () => {
    savedAccounts.list.mockResolvedValue([]);
    render(<SignInScreen />);
    await waitFor(() => expect(savedAccounts.list).toHaveBeenCalled());
    expect(screen.queryByLabelText(/^Use /)).toBeNull();
  });

  it('swaps to Sign Up in place from the segment, without pushing a route (#211)', () => {
    render(<SignInScreen />);
    fireEvent.click(screen.getByText('Sign Up'));
    expect(screen.getByLabelText('Email address')).toBeDefined();
    expect(h.push).not.toHaveBeenCalled();
    expect(h.replace).not.toHaveBeenCalled();
  });

  it('starts a guest session from Continue Without an Account', async () => {
    render(<SignInScreen />);
    fireEvent.click(screen.getByText('Continue Without an Account'));
    await waitFor(() => expect(h.startGuest).toHaveBeenCalled());
    await waitFor(() => expect(h.replace).toHaveBeenCalledWith('/(tabs)/workout'));
  });

  it('signs in with the typed identifier and password and lands on the workout tab', async () => {
    h.signIn.mockResolvedValue({
      ok: true,
      data: { user: { id: 'u1', email: 'alex@avuny.fit', username: 'alex_lifts' } },
    });
    render(<SignInScreen />);
    fireEvent.change(screen.getByLabelText('Email or Username'), { target: { value: 'alex@avuny.fit' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret123' } });
    fireEvent.click(screen.getByText('Sign In'));
    await waitFor(() => expect(h.signIn).toHaveBeenCalledWith('alex@avuny.fit', 'secret123'));
    await waitFor(() => expect(h.replace).toHaveBeenCalledWith('/(tabs)/workout'));
  });

  it('does not navigate on an empty submit and shows what came back', async () => {
    h.signIn.mockResolvedValue({
      ok: false,
      code: 'VALIDATION',
      message: 'Enter your email and password.',
    });
    render(<SignInScreen />);
    fireEvent.click(screen.getByText('Sign In'));
    await waitFor(() => expect(h.signIn).toHaveBeenCalledWith('', ''));
    expect(screen.getByRole('alert').textContent).toContain('Enter your email and password.');
    expect(h.replace).not.toHaveBeenCalled();
  });

  it('shows the failure message and stays on the screen when sign-in fails', async () => {
    h.signIn.mockResolvedValue({ ok: false, message: 'That password does not match.' });
    render(<SignInScreen />);
    fireEvent.change(screen.getByLabelText('Email or Username'), { target: { value: 'alex@avuny.fit' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'wrong' } });
    fireEvent.click(screen.getByText('Sign In'));
    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toContain('That password does not match.'),
    );
    expect(h.replace).not.toHaveBeenCalled();
  });
});
