/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

(globalThis as { __DEV__?: boolean }).__DEV__ = false;

/**
 * #43: the auth screens had no styles at all. These assertions are the guard
 * that they keep the house style from `src/ui/tokens.ts`, the same spacing and
 * type the other screens already use, so a refactor cannot quietly drop it
 * back to bare text. It proves the values are applied, not how they look on a
 * device; the captures at the exact head are the visual evidence.
 */
const h = vi.hoisted(() => ({ replace: vi.fn(), push: vi.fn() }));

vi.mock('expo', () => ({ requireNativeModule: () => ({}), requireOptionalNativeModule: () => null }));
vi.mock('../../db/client', () => ({ getLocalDb: async () => ({}) }));
vi.mock('expo-sqlite', () => ({ openDatabaseSync: () => ({ execSync() {}, prepareSync: () => ({ executeSync() {}, allSync: () => [], getSync: () => null }) }) }));
vi.mock('expo-secure-store', () => ({ getItemAsync: async () => null, setItemAsync: async () => undefined, deleteItemAsync: async () => undefined }));
vi.mock('expo-router', () => ({ useRouter: () => ({ replace: h.replace, push: h.push }), useLocalSearchParams: () => ({}) }));
vi.mock('react-native', () => ({
  View: 'div',
  Text: 'span',
  TextInput: 'input',
  Pressable: ({ onPress, children }: { onPress?: () => void; children?: unknown }) => (
    <button onClick={onPress}>{children as never}</button>
  ),
  StyleSheet: { create: (styles: unknown) => styles },
}));
vi.mock('../lib/session', () => ({
  expoSecureTokenStore: async () => ({ get: async () => 'token-1' }),
  loadLocalSession: async () => null,
  persistSession: vi.fn(),
  signOut: vi.fn(),
  clearLocalSession: vi.fn(),
  revalidateLocalSession: vi.fn(),
  validateRemoteSession: vi.fn(),
}));
vi.mock('../api/register', () => ({ registerWithEmail: vi.fn() }));
vi.mock('../api/claim', () => ({ claimPendingGuestData: vi.fn() }));
vi.mock('../lib/guest-rows', () => ({ loadGuestOwnedRows: vi.fn(), ownClaimedRows: vi.fn() }));
vi.mock('../lib/saved-accounts', () => ({ rememberAccount: vi.fn() }));

const { default: SignUpScreen } = await import('../../../../app/(auth)/sign-up');
const { spacing, type } = await import('../../../ui/tokens');

afterEach(() => cleanup());

describe('auth screens use the house style (#43)', () => {
  it('lays the sign-up screen out with the shared spacing and heading size', async () => {
    render(<SignUpScreen />);
    const heading = await screen.findByText('Create account');
    expect(heading.style.fontSize).toBe(`${type.heading}px`);

    const container = heading.parentElement as HTMLElement;
    expect(container.style.padding).toBe(`${spacing.xl}px`);
    expect(container.style.gap).toBe(`${spacing.md}px`);
  });
});
