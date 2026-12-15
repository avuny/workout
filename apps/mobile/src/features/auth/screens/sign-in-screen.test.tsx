/**
 * @vitest-environment jsdom
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

(globalThis as { __DEV__?: boolean }).__DEV__ = false;

/**
 * #45 criterion 1: the sign-in "Forgot password" entry must push the
 * forgot-password route. Rendering the real screen guards the route path
 * against drifting from app/(auth)/forgot-password.tsx.
 */
const h = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));

vi.mock('expo-router', () => ({
  useRouter: () => ({ push: h.push, replace: h.replace }),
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
vi.mock('../../onboarding/slide-carousel', () => ({
  OnboardingCarousel: () => null,
}));
vi.mock('../lib/session', () => ({
  expoSecureTokenStore: vi.fn(),
  persistSession: vi.fn(),
}));
vi.mock('../lib/guest', () => ({
  expoGuestStore: vi.fn(),
  startGuestSession: vi.fn(),
}));
vi.mock('../api/sign-in', () => ({ signInWithEmail: vi.fn() }));
vi.mock('../lib/saved-accounts', () => ({
  accountLabel: vi.fn(),
  forgetAccount: vi.fn(),
  listSavedAccounts: vi.fn(async () => []),
  prefillIdentifier: vi.fn(),
  rememberAccount: vi.fn(),
}));

const { default: SignInScreen } = await import('./sign-in-screen');

afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe('sign-in screen (#45)', () => {
  it('pushes /forgot-password when "Forgot password" is pressed', () => {
    render(<SignInScreen />);
    fireEvent.click(screen.getByText('Forgot password'));
    expect(h.push).toHaveBeenCalledWith('/forgot-password');
  });
});
