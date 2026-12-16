/**
 * @vitest-environment jsdom
 */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

(globalThis as { __DEV__?: boolean }).__DEV__ = false;

/**
 * #45: the forgot-password screen is the only mobile path to the existing
 * server OTP reset. These tests drive the real screen: request a code,
 * enter code + new password, land back on sign-in; and the generic
 * null-challenge answer never reveals whether the account exists.
 */
const h = vi.hoisted(() => ({
  replace: vi.fn(),
  push: vi.fn(),
  requestPasswordReset: vi.fn(),
  resetPasswordWithCode: vi.fn(),
}));

vi.mock('expo-router', () => ({
  useRouter: () => ({ replace: h.replace, push: h.push }),
  useLocalSearchParams: () => ({}),
}));
// The screens now take their top inset from the device, and this package is
// native-only: without the mock the suite cannot even collect the screen.
vi.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 24, bottom: 0, left: 0, right: 0 }),
}));
vi.mock('react-native', () => ({
  View: 'div',
  Text: 'span',
  TextInput: ({ accessibilityLabel, onChangeText, value, placeholder }: {
    accessibilityLabel?: string;
    onChangeText?: (text: string) => void;
    value?: string;
    placeholder?: string;
  }) => (
    <input
      aria-label={accessibilityLabel}
      onChange={(event) => onChangeText?.(event.target.value)}
      placeholder={placeholder}
      value={value ?? ''}
    />
  ),
  Pressable: ({ onPress, disabled, children }: {
    onPress?: () => void;
    disabled?: boolean;
    children?: unknown;
  }) => (
    <button disabled={disabled} onClick={onPress}>{children as never}</button>
  ),
  StyleSheet: { create: (styles: unknown) => styles },
}));
vi.mock('../api/forgot-password', () => ({
  requestPasswordReset: h.requestPasswordReset,
  resetPasswordWithCode: h.resetPasswordWithCode,
}));

const { default: ForgotPasswordScreen } = await import('./forgot-password-screen');

afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe('forgot-password screen (#45)', () => {
  it('requests a code, resets with code + new password, and returns to sign-in', async () => {
    h.requestPasswordReset.mockResolvedValue({
      ok: true,
      data: {
        otp: { challengeId: 'challenge-1', expiresAt: '2027-01-01T00:10:00.000Z', resendAvailableAt: '2027-01-01T00:01:00.000Z' },
        verificationEmailSent: true,
      },
    });
    h.resetPasswordWithCode.mockResolvedValue({ ok: true, data: { ok: true } });

    render(<ForgotPasswordScreen />);
    fireEvent.change(screen.getByLabelText('Email or username'), { target: { value: 'a@b.co' } });
    fireEvent.click(screen.getByText('Send reset code'));

    expect(await screen.findByText('We sent a 6-digit code to your email.')).toBeTruthy();
    expect(h.requestPasswordReset).toHaveBeenCalledWith('a@b.co');

    fireEvent.change(screen.getByLabelText('Reset code'), { target: { value: '123456' } });
    fireEvent.change(screen.getByLabelText('New password'), { target: { value: 'newpassword8' } });
    fireEvent.click(screen.getByText('Reset password'));

    await waitFor(() => expect(h.replace).toHaveBeenCalledWith('/sign-in'));
    expect(h.resetPasswordWithCode).toHaveBeenCalledWith('challenge-1', '123456', 'newpassword8');
  });

  it('stays generic when no challenge is issued and cannot reset without one', async () => {
    h.requestPasswordReset.mockResolvedValue({
      ok: true,
      data: { otp: null, verificationEmailSent: false },
    });

    render(<ForgotPasswordScreen />);
    fireEvent.change(screen.getByLabelText('Email or username'), { target: { value: 'nobody@example.com' } });
    fireEvent.click(screen.getByText('Send reset code'));

    expect(await screen.findByText('If an account matches that email or username, a code is on its way.')).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Reset code'), { target: { value: '123456' } });
    fireEvent.change(screen.getByLabelText('New password'), { target: { value: 'newpassword8' } });
    fireEvent.click(screen.getByText('Reset password'));

    expect(await screen.findByText('That code did not work. Request a new code and try again.')).toBeTruthy();
    expect(h.resetPasswordWithCode).not.toHaveBeenCalled();
    expect(h.replace).not.toHaveBeenCalled();
  });

  it('says honestly when email delivery is not configured', async () => {
    h.requestPasswordReset.mockResolvedValue({
      ok: true,
      data: {
        otp: { challengeId: 'challenge-1', expiresAt: '2027-01-01T00:10:00.000Z', resendAvailableAt: '2027-01-01T00:01:00.000Z' },
        verificationEmailSent: false,
      },
    });

    render(<ForgotPasswordScreen />);
    fireEvent.change(screen.getByLabelText('Email or username'), { target: { value: 'a@b.co' } });
    fireEvent.click(screen.getByText('Send reset code'));

    expect(await screen.findByText(/Email delivery is not configured yet, so no code was sent/)).toBeTruthy();
  });
});
