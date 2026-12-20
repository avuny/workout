/**
 * @vitest-environment jsdom
 */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

(globalThis as { __DEV__?: boolean }).__DEV__ = false;

/**
 * #107 (U4): Forgot Password to Khaled's mockup on the design kit — no hero,
 * no segmented control, no social buttons; one route, two states. Underneath
 * the redesign, #45's guarantees still hold: the generic null-challenge
 * answer never reveals whether the account exists, and a failed request is
 * never shown as a bad address. These tests drive the real screen through
 * both states and the failure paths the brief names: empty submit, unknown
 * address, rate-limited resend, network error.
 */
const h = vi.hoisted(() => ({
  replace: vi.fn(),
  push: vi.fn(),
  locale: 'en' as string,
  requestPasswordReset: vi.fn(),
  resetPasswordWithCode: vi.fn(),
}));

vi.mock('expo-router', () => ({
  useRouter: () => ({ replace: h.replace, push: h.push }),
  useLocalSearchParams: () => ({}),
}));
// The screen takes its top inset from the device (#117), and this package is
// native-only: without the mock the suite cannot even collect the screen.
vi.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 24, bottom: 0, left: 0, right: 0 }),
}));
vi.mock('../../../i18n/use-translation', async () => {
  const { createTranslator } = await import('../../../i18n/translate');
  return {
    useTranslation: () => createTranslator(h.locale as 'en' | 'ar'),
  };
});
vi.mock('../../../i18n/locale-context', () => ({ useLocale: () => ({ locale: h.locale }) }));
vi.mock('react-native', () => {
  // Flattened, because the app's Text merges its variant style with the style
  // prop into an array and react-dom cannot set an array as style.
  const flatten = (style: unknown): Record<string, unknown> | undefined => {
    if (!style) return undefined;
    if (Array.isArray(style)) return Object.assign({}, ...style.map(flatten));
    return style as Record<string, unknown>;
  };
  return {
    View: ({ style, children, testID }: { style?: unknown; children?: unknown; testID?: string }) => (
      <div data-testid={testID} data-style={JSON.stringify(flatten(style))}>
        {children as never}
      </div>
    ),
    Text: ({
      style,
      children,
      accessibilityRole,
      testID,
    }: {
      style?: unknown;
      children?: unknown;
      accessibilityRole?: string;
      testID?: string;
    }) => (
      <span role={accessibilityRole} data-testid={testID} data-style={JSON.stringify(flatten(style))}>
        {children as never}
      </span>
    ),
    ActivityIndicator: () => <span data-testid="spinner" />,
    TextInput: ({
      accessibilityLabel,
      onChangeText,
      value,
      placeholder,
      style,
      className,
      ref,
    }: {
      accessibilityLabel?: string;
      onChangeText?: (text: string) => void;
      value?: string;
      placeholder?: string;
      style?: unknown;
      className?: string;
      ref?: never;
    }) => (
      <input
        ref={ref}
        className={className}
        aria-label={accessibilityLabel}
        onChange={(event) => onChangeText?.(event.target.value)}
        placeholder={placeholder}
        value={value ?? ''}
        data-style={JSON.stringify(flatten(style))}
      />
    ),
    Pressable: ({
      onPress,
      disabled,
      children,
      className,
      style,
      testID,
      accessibilityLabel,
      accessibilityState,
    }: {
      onPress?: () => void;
      disabled?: boolean;
      children?: unknown;
      className?: string;
      style?: unknown;
      testID?: string;
      accessibilityLabel?: string;
      accessibilityState?: unknown;
    }) => (
      <button
        className={className}
        data-testid={testID}
        aria-label={accessibilityLabel}
        data-state={JSON.stringify(accessibilityState)}
        data-style={JSON.stringify(
          typeof style === 'function'
            ? (style as (s: { pressed: boolean }) => unknown)({ pressed: false })
            : flatten(style),
        )}
        onClick={disabled ? undefined : onPress}
      >
        {children as never}
      </button>
    ),
    StyleSheet: { create: (styles: unknown) => styles },
  };
});
vi.mock('../api/forgot-password', () => ({
  requestPasswordReset: h.requestPasswordReset,
  resetPasswordWithCode: h.resetPasswordWithCode,
}));

const { default: ForgotPasswordScreen } = await import('./forgot-password-screen');

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  h.locale = 'en';
});

const issued = {
  ok: true,
  data: {
    otp: {
      challengeId: 'challenge-1',
      expiresAt: '2027-01-01T00:10:00.000Z',
      resendAvailableAt: '2027-01-01T00:01:00.000Z',
    },
    verificationEmailSent: true,
  },
};

async function toCodeState() {
  h.requestPasswordReset.mockResolvedValue(issued);
  render(<ForgotPasswordScreen />);
  fireEvent.change(screen.getByLabelText('Email or Username'), { target: { value: 'a@b.co' } });
  fireEvent.click(screen.getByText('Send Reset Code'));
  expect(await screen.findByText('We sent a 6-digit code to your email.')).toBeTruthy();
}

describe('forgot-password screen (#107)', () => {
  it('draws the mockup: back arrow, title, subtitle, one field, primary, centred link — no hero, segments or social', () => {
    render(<ForgotPasswordScreen />);
    expect(screen.getByTestId('forgot-back-glyph').textContent).toBe('←');
    const title = screen.getByText('Forgot Your Password?');
    expect(JSON.parse(title.dataset.style as string).fontSize).toBe(26);
    expect(JSON.parse(title.dataset.style as string).fontWeight).toBe('800');
    expect(
      screen.getByText('Enter your email or username and we will send a 6-digit reset code.'),
    ).toBeTruthy();
    const field = screen.getByLabelText('Email or Username');
    // #250: h-11 is the 44pt field height, on the class layer.
    expect(field.className).toContain('h-11');
    // #250: h-12 is the 48pt primary height, on the class layer.
    const submit = screen.getByTestId('forgot-submit');
    expect(submit.className).toContain('h-12');
    expect(screen.getByText('Back to Sign In')).toBeTruthy();
    // The Log In layout must not leak into this screen.
    expect(screen.queryByText('Welcome Back')).toBeNull();
    expect(screen.queryByText('Google')).toBeNull();
    expect(screen.queryByText('Apple')).toBeNull();
    expect(screen.queryByText('Log In')).toBeNull();
  });

  it('flips the back arrow in Arabic', () => {
    h.locale = 'ar';
    render(<ForgotPasswordScreen />);
    expect(screen.getByTestId('forgot-back-glyph').textContent).toBe('→');
  });

  it('empty submit sends nothing: the primary action is inert until an identifier is typed', () => {
    render(<ForgotPasswordScreen />);
    const submit = screen.getByTestId('forgot-submit');
    expect(JSON.parse(submit.dataset.state as string).disabled).toBe(true);
    fireEvent.click(screen.getByText('Send Reset Code'));
    expect(h.requestPasswordReset).not.toHaveBeenCalled();
    expect(screen.getByText('Forgot Your Password?')).toBeTruthy();
  });

  it('requests a code, shows the second state on the same screen, resets and returns to sign-in', async () => {
    h.resetPasswordWithCode.mockResolvedValue({ ok: true, data: { ok: true } });
    await toCodeState();
    expect(h.requestPasswordReset).toHaveBeenCalledWith('a@b.co');
    // Title and primary action share the words; both must be present.
    expect(screen.getAllByText('Reset Password')).toHaveLength(2);
    for (let digit = 1; digit <= 6; digit += 1) {
      expect(screen.getByLabelText(`Digit ${digit} of 6`)).toBeTruthy();
    }
    // Paste spreads across the six boxes, as a code arriving by message would.
    fireEvent.change(screen.getByLabelText('Digit 1 of 6'), { target: { value: '123456' } });
    fireEvent.change(screen.getByLabelText('New Password'), { target: { value: 'newpassword8' } });
    fireEvent.change(screen.getByLabelText('Confirm New Password'), {
      target: { value: 'newpassword8' },
    });
    fireEvent.click(screen.getByTestId('forgot-reset'));

    await waitFor(() => expect(h.replace).toHaveBeenCalledWith('/sign-in'));
    expect(h.resetPasswordWithCode).toHaveBeenCalledWith('challenge-1', '123456', 'newpassword8');
  });

  it('stays generic for an unknown address and cannot reset without a challenge', async () => {
    h.requestPasswordReset.mockResolvedValue({
      ok: true,
      data: { otp: null, verificationEmailSent: false },
    });
    render(<ForgotPasswordScreen />);
    fireEvent.change(screen.getByLabelText('Email or Username'), {
      target: { value: 'nobody@example.com' },
    });
    fireEvent.click(screen.getByText('Send Reset Code'));

    expect(
      await screen.findByText('If an account matches that email or username, a code is on its way.'),
    ).toBeTruthy();
    expect(screen.queryByText(/no such account/i)).toBeNull();

    fireEvent.change(screen.getByLabelText('Digit 1 of 6'), { target: { value: '123456' } });
    fireEvent.change(screen.getByLabelText('New Password'), { target: { value: 'newpassword8' } });
    fireEvent.change(screen.getByLabelText('Confirm New Password'), {
      target: { value: 'newpassword8' },
    });
    fireEvent.click(screen.getByTestId('forgot-reset'));

    expect(
      await screen.findByText('That code did not work. Request a new code and try again.'),
    ).toBeTruthy();
    expect(h.resetPasswordWithCode).not.toHaveBeenCalled();
    expect(h.replace).not.toHaveBeenCalled();
  });

  it('shows a network failure as a failed request, not as a bad address, and stays on the first state', async () => {
    h.requestPasswordReset.mockResolvedValue({
      ok: false,
      code: 'NETWORK',
      message: 'Could not reach the server. Check your connection and try again.',
    });
    render(<ForgotPasswordScreen />);
    fireEvent.change(screen.getByLabelText('Email or Username'), { target: { value: 'a@b.co' } });
    fireEvent.click(screen.getByText('Send Reset Code'));

    expect(
      await screen.findByText('Could not reach the server. Check your connection and try again.'),
    ).toBeTruthy();
    expect(screen.getByText('Forgot Your Password?')).toBeTruthy();
    expect(screen.queryByLabelText('Digit 1 of 6')).toBeNull();
  });

  it('rate-limited resend says so and keeps the code state', async () => {
    await toCodeState();
    h.requestPasswordReset.mockResolvedValue({
      ok: false,
      code: 'OTP_RATE_LIMITED',
      message: 'Too many codes requested. Please try again later.',
    });
    fireEvent.click(screen.getByText('Request Another Code'));

    expect(
      await screen.findByText('Too many codes requested. Please try again later.'),
    ).toBeTruthy();
    expect(h.requestPasswordReset).toHaveBeenCalledTimes(2);
    expect(screen.getByLabelText('Digit 1 of 6')).toBeTruthy();
  });

  it('shows a rate-limited request in Arabic, not the raw English message (#131)', async () => {
    h.locale = 'ar';
    h.requestPasswordReset.mockResolvedValue({
      ok: false,
      code: 'OTP_RATE_LIMITED',
      message: 'Too many codes requested. Please try again later.',
    });
    render(<ForgotPasswordScreen />);
    fireEvent.change(screen.getByLabelText('Email or Username'), {
      target: { value: 'a@b.co' },
    });
    fireEvent.click(screen.getByText('Send Reset Code'));

    expect(
      await screen.findByText('طلبات كثيرة جدًا. يرجى المحاولة لاحقًا.'),
    ).toBeTruthy();
    expect(
      screen.queryByText('Too many codes requested. Please try again later.'),
    ).toBeNull();
  });

  it('mismatched confirm password never reaches the server', async () => {
    await toCodeState();
    fireEvent.change(screen.getByLabelText('Digit 1 of 6'), { target: { value: '123456' } });
    fireEvent.change(screen.getByLabelText('New Password'), { target: { value: 'newpassword8' } });
    fireEvent.change(screen.getByLabelText('Confirm New Password'), {
      target: { value: 'different8' },
    });
    fireEvent.click(screen.getByTestId('forgot-reset'));

    expect(await screen.findByText('Passwords do not match.')).toBeTruthy();
    expect(h.resetPasswordWithCode).not.toHaveBeenCalled();
  });

  it('back arrow and Back to Sign In both return to Log In', () => {
    render(<ForgotPasswordScreen />);
    fireEvent.click(screen.getByTestId('forgot-back'));
    expect(h.replace).toHaveBeenCalledWith('/sign-in');
    h.replace.mockClear();
    fireEvent.click(screen.getByText('Back to Sign In'));
    expect(h.replace).toHaveBeenCalledWith('/sign-in');
  });

  it('says honestly when email delivery is not configured', async () => {
    h.requestPasswordReset.mockResolvedValue({
      ok: true,
      data: { ...issued.data, verificationEmailSent: false },
    });
    render(<ForgotPasswordScreen />);
    fireEvent.change(screen.getByLabelText('Email or Username'), { target: { value: 'a@b.co' } });
    fireEvent.click(screen.getByText('Send Reset Code'));
    expect(
      await screen.findByText(/Email delivery is not configured yet, so no code was sent/),
    ).toBeTruthy();
  });
});
