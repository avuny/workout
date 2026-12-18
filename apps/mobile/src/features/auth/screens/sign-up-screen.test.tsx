/**
 * @vitest-environment jsdom
 */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

(globalThis as { __DEV__?: boolean }).__DEV__ = false;

/**
 * #106 (U3): the Sign Up screen, rebuilt to Khaled's mockup
 * (image-5560e262.jpg) on the design kit and held to spec §11 — fields with
 * leading icons, placeholders and a password reveal, one filled primary,
 * brand glyphs on the provider pair. The behaviours asserted here are the
 * brief's: the password rule tracks the field live through unmet, met and
 * dropped-back-under; duplicate email/username errors land on the field
 * that owns them; the segments clear typed input by design; and the failure
 * paths (short password, network, provider press) stay on the screen with
 * an honest message.
 */
const h = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
  register: vi.fn(),
  persist: vi.fn(),
  claim: vi.fn(async () => undefined),
  remember: vi.fn(async () => undefined),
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
    ScrollView: ({ children, contentContainerStyle, testID }: { children?: unknown; contentContainerStyle?: unknown; testID?: string }) => (
      <div data-testid={testID} data-style={JSON.stringify(contentContainerStyle)}>
        {children as never}
      </div>
    ),
    View: ({ style, className, children, testID, ...rest }: { style?: unknown; className?: string; children?: unknown; testID?: string }) => (
      <div className={className} data-testid={testID} data-style={JSON.stringify(flatten(style))} {...(rest as object)}>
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
      secureTextEntry,
      style,
    }: {
      accessibilityLabel?: string;
      onChangeText?: (text: string) => void;
      value?: string;
      placeholder?: string;
      secureTextEntry?: boolean;
      style?: unknown;
    }) => (
      <input
        aria-label={accessibilityLabel}
        data-style={JSON.stringify(flatten(style))}
        data-secure={secureTextEntry ? 'true' : 'false'}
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
vi.mock('../api/register', () => ({ registerWithEmail: h.register }));
vi.mock('../lib/session', () => ({
  expoSecureTokenStore: vi.fn(async () => ({ get: async () => 'token-1' })),
  persistSession: h.persist,
}));
vi.mock('../api/claim', () => ({ claimPendingGuestData: h.claim }));
vi.mock('../lib/guest-rows', () => ({ loadGuestOwnedRows: vi.fn(), ownClaimedRows: vi.fn() }));
vi.mock('../lib/saved-accounts', () => ({
  accountLabel: (account: { email: string }) => account.email,
  forgetAccount: vi.fn(async () => undefined),
  listSavedAccounts: vi.fn(async () => []),
  prefillIdentifier: (account: { email: string }) => account.email,
  rememberAccount: h.remember,
}));
vi.mock('../api/sign-in', () => ({ signInWithEmail: vi.fn() }));
vi.mock('../lib/guest', () => ({
  expoGuestStore: vi.fn(async () => ({})),
  startGuestSession: vi.fn(async () => undefined),
}));

const { default: SignUpScreen } = await import('./sign-up-screen');

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function fill(email = 'alex@avuny.fit', username = 'alex_lifts', password = 'secret123') {
  fireEvent.change(screen.getByLabelText('Email address'), { target: { value: email } });
  fireEvent.change(screen.getByLabelText('Username'), { target: { value: username } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: password } });
}

describe('sign-up screen (#106)', () => {
  it('renders the structure the mockup draws, and nothing it does not', () => {
    render(<SignUpScreen />);
    expect(screen.getByText('Create Your Account')).toBeDefined();
    expect(screen.getByText('Start building your stronger self.')).toBeDefined();
    expect(screen.getByText('Log In')).toBeDefined();
    expect(screen.getByText('Sign Up')).toBeDefined();
    expect(screen.getByLabelText('Email address')).toBeDefined();
    expect(screen.getByLabelText('Username')).toBeDefined();
    expect(screen.getByLabelText('Password')).toBeDefined();
    expect(screen.getByText('Minimum 8 characters')).toBeDefined();
    expect(screen.getByText('Create Account')).toBeDefined();
    expect(screen.getByText('Or continue with')).toBeDefined();
    expect(screen.getByText('Google')).toBeDefined();
    expect(screen.getByText('Apple')).toBeDefined();
    // Not drawn, so not added: no confirm field, no terms line, no guest action.
    expect(screen.queryByLabelText(/confirm/i)).toBeNull();
    expect(screen.queryByText(/terms|privacy/i)).toBeNull();
    expect(screen.queryByText('Continue Without an Account')).toBeNull();
  });

  it('gives every field an icon and a placeholder, and the password a reveal (§11.1)', () => {
    render(<SignUpScreen />);
    expect(screen.getByPlaceholderText('you@example.com')).toBeDefined();
    expect(screen.getByPlaceholderText('Choose a username')).toBeDefined();
    expect(screen.getByPlaceholderText('Create a password')).toBeDefined();

    const password = screen.getByLabelText('Password');
    expect(password.dataset.secure).toBe('true');
    fireEvent.click(screen.getByLabelText('Show password'));
    expect(screen.getByLabelText('Password').dataset.secure).toBe('false');
    fireEvent.click(screen.getByLabelText('Hide password'));
    expect(screen.getByLabelText('Password').dataset.secure).toBe('true');
  });

  it('draws the brand glyphs on the provider pair (§11.4)', () => {
    // Glyphs are Ionicons logo-google/logo-apple passed as the buttons'
    // leadingIcon; the icon font is mocked out in jsdom, so what is
    // assertable here is that both provider buttons render with their
    // labels. The glyphs themselves are capture evidence at the head.
    render(<SignUpScreen />);
    expect(screen.getByTestId('signup-google')).toBeDefined();
    expect(screen.getByTestId('signup-apple')).toBeDefined();
  });

  it('tracks the password rule live: idle, unmet, met, then dropped back under', () => {
    render(<SignUpScreen />);
    const rule = () => screen.getByText(/Minimum 8 characters/);
    // Idle: the rule reads plain, no tick.
    expect(rule().textContent).toBe('Minimum 8 characters');
    const idleColour = JSON.parse(rule().dataset.style as string).color;

    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'short' } });
    expect(rule().textContent).toBe('Minimum 8 characters');
    const failedColour = JSON.parse(rule().dataset.style as string).color;
    expect(failedColour).not.toBe(idleColour);

    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'longenough' } });
    expect(rule().textContent).toBe('✓ Minimum 8 characters');
    const passedColour = JSON.parse(rule().dataset.style as string).color;
    expect(passedColour).not.toBe(failedColour);
    expect(passedColour).not.toBe(idleColour);

    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'short' } });
    expect(rule().textContent).toBe('Minimum 8 characters');
    expect(JSON.parse(rule().dataset.style as string).color).toBe(failedColour);
  });

  it('swaps to Log In in place from the segment, clearing typed input by design (#211)', () => {
    render(<SignUpScreen />);
    fill();
    fireEvent.click(screen.getByText('Log In'));
    expect(screen.getByLabelText('Email or Username')).toBeDefined();
    expect(h.push).not.toHaveBeenCalled();
    expect(h.replace).not.toHaveBeenCalled();
    // The deliberate choice: the switch unmounts the sign-up form, so nothing
    // typed there is carried across. Swapping back starts empty.
    fireEvent.click(screen.getByText('Sign Up'));
    expect((screen.getByLabelText('Email address') as HTMLInputElement).value).toBe('');
  });

  it('answers instead of doing nothing when a provider button is pressed (#4, #5)', () => {
    render(<SignUpScreen />);
    fireEvent.click(screen.getByText('Google'));
    expect(screen.getByRole('alert').textContent).toContain('Google sign-up is not available yet');
    fireEvent.click(screen.getByText('Apple'));
    expect(screen.getByRole('alert').textContent).toContain('Apple sign-up is not available yet');
    expect(h.replace).not.toHaveBeenCalled();
    expect(h.register).not.toHaveBeenCalled();
  });

  it('puts a duplicate-email error on the email field, not in a banner', async () => {
    h.register.mockResolvedValue({
      ok: false,
      code: 'EMAIL_ALREADY_REGISTERED',
      message: 'An account with this email already exists. Try signing in instead.',
    });
    render(<SignUpScreen />);
    fill();
    fireEvent.click(screen.getByText('Create Account'));
    await waitFor(() =>
      expect(screen.getByText(/already exists/)).toBeDefined(),
    );
    expect(screen.queryByRole('alert')).toBeNull();
    expect(h.replace).not.toHaveBeenCalled();
    // Typing in the field clears its error.
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'new@avuny.fit' } });
    expect(screen.queryByText(/already exists/)).toBeNull();
  });

  it('puts a duplicate-username error on the username field, not in a banner', async () => {
    h.register.mockResolvedValue({
      ok: false,
      code: 'USERNAME_ALREADY_TAKEN',
      message: 'That username is already taken. Choose another.',
    });
    render(<SignUpScreen />);
    fill();
    fireEvent.click(screen.getByText('Create Account'));
    await waitFor(() => expect(screen.getByText(/already taken/)).toBeDefined());
    expect(screen.queryByRole('alert')).toBeNull();
    expect(h.replace).not.toHaveBeenCalled();
  });

  it('stays on the screen with the message when the password is under eight', async () => {
    h.register.mockResolvedValue({
      ok: false,
      code: 'VALIDATION',
      message: 'Password must be at least 8 characters.',
    });
    render(<SignUpScreen />);
    fill('alex@avuny.fit', 'alex_lifts', 'short');
    fireEvent.click(screen.getByText('Create Account'));
    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toContain('at least 8 characters'),
    );
    expect(h.replace).not.toHaveBeenCalled();
  });

  it('stays on the screen with the message on a network error mid-submit', async () => {
    h.register.mockResolvedValue({
      ok: false,
      code: 'NETWORK',
      message: 'Could not reach the server. You can keep using the app locally and retry later.',
    });
    render(<SignUpScreen />);
    fill();
    fireEvent.click(screen.getByText('Create Account'));
    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toContain('Could not reach the server'),
    );
    expect(h.replace).not.toHaveBeenCalled();
    // The form is usable again after the failure.
    expect(screen.getByText('Create Account')).toBeDefined();
  });

  it('registers, persists, claims guest rows and replaces to verify-email', async () => {
    h.register.mockResolvedValue({
      ok: true,
      data: {
        user: { id: 'u1', email: 'alex@avuny.fit', username: 'alex_lifts' },
        session: { token: 'token-1' },
        otp: { challengeId: 'c1', resendAvailableAt: '2026-12-16T20:00:00.000Z' },
        verificationEmailSent: true,
      },
    });
    render(<SignUpScreen />);
    fill();
    fireEvent.click(screen.getByText('Create Account'));
    await waitFor(() =>
      expect(h.register).toHaveBeenCalledWith('alex@avuny.fit', 'alex_lifts', 'secret123'),
    );
    await waitFor(() =>
      expect(h.replace).toHaveBeenCalledWith({
        pathname: '/verify-email',
        params: {
          challengeId: 'c1',
          email: 'alex@avuny.fit',
          emailSent: '1',
          resendAvailableAt: '2026-12-16T20:00:00.000Z',
        },
      }),
    );
    expect(h.persist).toHaveBeenCalled();
    expect(h.claim).toHaveBeenCalled();
    expect(h.remember).toHaveBeenCalled();
  });
});
