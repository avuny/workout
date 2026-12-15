/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen } from '@testing-library/react';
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
  loadLocalSession: vi.fn(async () => ({
    userId: 'user-1',
    email: 'a@b.co',
    emailVerified: true,
    expiresAt: '2030-01-01T00:00:00.000Z',
    username: 'khaled',
  })),
}));

vi.mock('expo', () => ({ requireNativeModule: () => ({}), requireOptionalNativeModule: () => null }));
vi.mock('expo-sqlite', () => ({ openDatabaseSync: () => ({ execSync() {}, prepareSync: () => ({ executeSync() {}, allSync: () => [], getSync: () => null }) }) }));
vi.mock('expo-secure-store', () => ({ getItemAsync: async () => null, setItemAsync: async () => undefined, deleteItemAsync: async () => undefined }));
vi.mock('expo-router', () => ({ useRouter: () => ({ replace: h.replace, push: h.push }) }));

vi.mock('react-native', () => ({
  View: 'div',
  Text: 'span',
  Pressable: ({ onPress, children }: { onPress?: () => void; children?: unknown }) => (
    <button onClick={onPress}>{children as never}</button>
  ),
  // The auth screens now import their styles from ./auth-styles (#43), so the
  // mock has to carry StyleSheet or the whole route fails to load.
  StyleSheet: { create: (styles: unknown) => styles },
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

const { default: ProfileScreen } = await import('../../../../app/(tabs)/profile');

afterEach(() => cleanup());

describe('Profile sign-out (#2 Slice 1)', () => {
  it('shows who is signed in and says local data stays on the device', async () => {
    render(<ProfileScreen />);
    expect(await screen.findByText('@khaled · a@b.co')).toBeTruthy();
    expect(screen.getByText('Signing out keeps your local data on this device.')).toBeTruthy();
  });

  it('signs out on press and returns to sign-in', async () => {
    render(<ProfileScreen />);
    const button = await screen.findByText('Sign out');
    button.click();
    await vi.waitFor(() => expect(h.signOut).toHaveBeenCalledTimes(1));
    await vi.waitFor(() => expect(h.replace).toHaveBeenCalledWith('/sign-in'));
  });
});
