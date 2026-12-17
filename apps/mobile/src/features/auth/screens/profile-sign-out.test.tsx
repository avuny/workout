/**
 * @vitest-environment jsdom
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

// The Expo runtime reads this global at import time; jsdom does not define it.
(globalThis as { __DEV__?: boolean }).__DEV__ = false;

/**
 * #2 Slice 1: "sign-out returns to auth and explains local-data effect" was a
 * code read. The repo has no device, so the Profile route is rendered here with
 * react-native's primitives mapped to host elements and the router stubbed.
 * This proves what the screen says and what pressing Sign out does; it does not
 * prove native navigation or the on-device database.
 */
const h = vi.hoisted(() => ({
  replace: vi.fn(),
  push: vi.fn(),
  signOut: vi.fn(async () => ({ serverRevoked: true })),
  locale: 'en' as string,
  loadLocalSession: vi.fn(async () => ({
    userId: 'user-1',
    email: 'a@b.co',
    emailVerified: true,
    expiresAt: '2030-01-01T00:00:00.000Z',
    username: 'khaled',
  })),
}));

vi.mock('expo', () => ({
  requireNativeModule: () => ({}),
  requireOptionalNativeModule: () => null,
}));
vi.mock('expo-sqlite', () => ({
  openDatabaseSync: () => ({
    execSync() {},
    prepareSync: () => ({
      executeSync() {},
      allSync: () => [],
      getSync: () => null,
    }),
  }),
}));
vi.mock('expo-secure-store', () => ({
  getItemAsync: async () => null,
  setItemAsync: async () => undefined,
  deleteItemAsync: async () => undefined,
}));
vi.mock('expo-router', () => ({
  useRouter: () => ({ replace: h.replace, push: h.push }),
}));
vi.mock('../../../i18n', async () => {
  const { createTranslator } = await import('../../../i18n/translate');
  return {
    useLocale: () => ({ locale: h.locale }),
    useTranslation: () => createTranslator(h.locale as 'en' | 'ar'),
  };
});

// The screens now take their top inset from the device, and this package is
// native-only: without the mock the suite cannot even collect the screen.
vi.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 24, bottom: 0, left: 0, right: 0 }),
}));
vi.mock('react-native', () => ({
  // Host elements that drop style: the kit buttons carry RN style objects
  // (transform arrays) that react-dom cannot set, as auth-styles.test notes.
  View: ({ children }: { children?: unknown }) => (
    <div>{children as never}</div>
  ),
  Text: ({ children }: { children?: unknown }) => (
    <span>{children as never}</span>
  ),
  ScrollView: ({ children }: { children?: unknown }) => (
    <div>{children as never}</div>
  ),
  ActivityIndicator: () => <span />,
  Pressable: ({
    onPress,
    disabled,
    children,
  }: {
    onPress?: () => void;
    disabled?: boolean;
    children?: unknown;
  }) => (
    <button disabled={disabled} onClick={onPress}>
      {children as never}
    </button>
  ),
  // The auth screens now import their styles from ./auth-styles (#43), so the
  // mock has to carry StyleSheet or the whole route fails to load.
  StyleSheet: { create: (styles: unknown) => styles },
  // The auth feature index also re-exports the react-native-reusables Log In
  // spike, whose components resolve their class lists through Platform.select
  // at module scope. Without this the whole feature fails to import here.
  Platform: {
    OS: 'ios',
    select: (options: Record<string, unknown>) =>
      options.ios ?? options.native ?? options.default,
  },
}));

vi.mock('../lib/session', () => ({
  expoSecureTokenStore: async () => ({ get: async () => 'token-1' }),
  loadLocalSession: h.loadLocalSession,
  signOut: h.signOut,
  clearLocalSession: vi.fn(),
  persistSession: vi.fn(),
  revalidateLocalSession: vi.fn(),
  validateRemoteSession: vi.fn(),
}));

// The linked-providers section (#6) has its own render tests; stub it
// here so this suite stays about sign-out and never hits the network.
vi.mock('../../profile', () => ({
  LinkedProvidersSection: () => null,
  linkedProvidersAr: {},
  linkedProvidersEn: {},
}));

const { default: ProfileScreen } =
  await import('../../../../app/(tabs)/profile');

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  h.locale = 'en';
  h.signOut.mockResolvedValue({ serverRevoked: true });
});

describe('Profile sign-out (#2 Slice 1)', () => {
  it('shows who is signed in and says local data stays on the device', async () => {
    render(<ProfileScreen />);
    expect(await screen.findByText('@khaled · a@b.co')).toBeTruthy();
    expect(
      screen.getByText('Signing out keeps your local data on this device.'),
    ).toBeTruthy();
  });

  it('explains the local-data effect before confirming, and signs out only on confirm (#8 criterion 8)', async () => {
    render(<ProfileScreen />);
    fireEvent.click(await screen.findByText('Sign out'));
    // Confirmation step: explanation shown, nothing signed out yet.
    expect(await screen.findByText('Sign out?')).toBeTruthy();
    expect(screen.getByText(/stay saved on this device/)).toBeTruthy();
    expect(screen.getByText(/Nothing is deleted/)).toBeTruthy();
    expect(h.signOut).not.toHaveBeenCalled();
    expect(h.replace).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('Sign out'));
    await vi.waitFor(() => expect(h.signOut).toHaveBeenCalledTimes(1));
    await vi.waitFor(() => expect(h.replace).toHaveBeenCalledWith('/sign-in'));
  });

  it('cancel keeps the session and closes the confirmation', async () => {
    render(<ProfileScreen />);
    fireEvent.click(await screen.findByText('Sign out'));
    fireEvent.click(await screen.findByText('Stay signed in'));
    expect(screen.queryByText('Sign out?')).toBeNull();
    expect(h.signOut).not.toHaveBeenCalled();
    expect(h.replace).not.toHaveBeenCalled();
  });

  it('shows the error and stays open when sign-out fails, then retries', async () => {
    h.signOut.mockRejectedValueOnce(new Error('secure store unavailable'));
    render(<ProfileScreen />);
    fireEvent.click(await screen.findByText('Sign out'));
    fireEvent.click(await screen.findByText('Sign out'));
    expect(await screen.findByText(/Sign-out did not finish/)).toBeTruthy();
    expect(screen.getByText('Sign out?')).toBeTruthy();
    expect(h.replace).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('Sign out'));
    await vi.waitFor(() => expect(h.replace).toHaveBeenCalledWith('/sign-in'));
  });

  it('drops a double-tap while sign-out is in flight', async () => {
    let release: (value: { serverRevoked: boolean }) => void = () => undefined;
    h.signOut.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          release = resolve;
        }),
    );
    render(<ProfileScreen />);
    fireEvent.click(await screen.findByText('Sign out'));
    const confirm = await screen.findByText('Sign out');
    fireEvent.click(confirm);
    fireEvent.click(confirm);
    await vi.waitFor(() => expect(h.signOut).toHaveBeenCalledTimes(1));
    release({ serverRevoked: true });
    await vi.waitFor(() => expect(h.replace).toHaveBeenCalledWith('/sign-in'));
  });

  it('renders the English fallback on screen for the untranslated onboarding label in ar', async () => {
    // Coordinator note on #131 (comment 7818870252): fallbackKeys
    // membership proves the catalogue's bookkeeping, not what an
    // Arabic user sees. This asserts the rendered output: the
    // untranslated label reads in English on the Arabic screen,
    // beside shipped Arabic copy, rather than being blank or a key.
    h.locale = 'ar';
    render(<ProfileScreen />);
    expect(await screen.findByText('Show onboarding again')).toBeTruthy();
    expect(screen.getByText('تسجيل الخروج')).toBeTruthy();
    expect(screen.queryByText('profile.showOnboardingAgain')).toBeNull();
  });

  it('shows the confirmation in Arabic when the locale is ar', async () => {
    h.locale = 'ar';
    render(<ProfileScreen />);
    fireEvent.click(await screen.findByText('تسجيل الخروج'));
    expect(
      await screen.findByText('لن يُحذف أي شيء.', { exact: false }),
    ).toBeTruthy();
    expect(h.signOut).not.toHaveBeenCalled();
  });
});
