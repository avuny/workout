/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

(globalThis as { __DEV__?: boolean }).__DEV__ = false;

/**
 * #2 Slice 1: "signed-out user cannot reach tabs" was a code read of the tabs
 * layout's `Redirect`. This renders the real layout with react-native's
 * primitives mapped to host elements and the session/guest stores stubbed, so
 * the guard is a run rather than a read. It does not prove native navigation.
 */
const h = vi.hoisted(() => ({
  session: null as null | {
    userId: string;
    email: string;
    emailVerified: boolean;
    expiresAt: string;
    username: string | null;
  },
  guest: null as null | { startedAt: string },
  redirects: [] as string[],
}));

vi.mock('expo', () => ({
  requireNativeModule: () => ({}),
  requireOptionalNativeModule: () => null,
}));
vi.mock('../../db/client', () => ({ getLocalDb: async () => ({}) }));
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
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  Redirect: ({ href }: { href: string }) => {
    h.redirects.push(href);
    return <div data-testid="redirect" data-href={href} />;
  },
  Tabs: Object.assign(
    ({ children }: { children?: unknown }) => (
      <div data-testid="tabs">{children as never}</div>
    ),
    { Screen: () => null },
  ),
}));

vi.mock('react-native', () => ({
  View: 'div',
  Text: 'span',
  StyleSheet: { create: (s: unknown) => s },
}));
vi.mock('../../i18n', async () => {
  const { createTranslator } = await import('@avuny/workout-contracts');
  return {
    useLocale: () => ({ locale: 'en' }),
    useTranslation: () => createTranslator('en'),
  };
});
vi.mock('../app-shell/tab-icon', () => ({ TabBarIcon: () => null }));
vi.mock('../../workouts', () => ({ MinimizedWorkoutBarContainer: () => null }));
vi.mock('./lib/guest', () => ({
  expoGuestStore: async () => ({}),
  loadGuestSession: async () => h.guest,
  entryRoute: () => '/sign-in',
}));
vi.mock('./index', () => ({
  expoSecureTokenStore: async () => ({ get: async () => null }),
  revalidateLocalSession: async () => ({ session: h.session, cleared: false }),
  loadLocalSession: async () => h.session,
  signOut: vi.fn(),
  clearLocalSession: vi.fn(),
  persistSession: vi.fn(),
  validateRemoteSession: vi.fn(),
  guardRoute: vi.fn(),
  isCredentialExpired: vi.fn(),
  shouldRefreshSession: vi.fn(),
}));
vi.mock('./lib/session', () => ({
  expoSecureTokenStore: async () => ({ get: async () => null }),
  revalidateLocalSession: async () => ({ session: h.session, cleared: false }),
  loadLocalSession: async () => h.session,
  signOut: vi.fn(),
  clearLocalSession: vi.fn(),
  persistSession: vi.fn(),
  validateRemoteSession: vi.fn(),
}));

const { default: TabsLayout } = await import('../../../app/(tabs)/_layout');

afterEach(() => {
  cleanup();
  h.redirects.length = 0;
});

describe('protected tabs (#2 Slice 1)', () => {
  it('sends a signed-out visitor with no guest session to sign-in', async () => {
    h.session = null;
    h.guest = null;
    render(<TabsLayout />);
    const redirect = await screen.findByTestId('redirect');
    expect(redirect.getAttribute('data-href')).toBe('/sign-in');
    expect(screen.queryByTestId('tabs')).toBeNull();
  });

  it('renders the tabs for a signed-in session', async () => {
    h.session = {
      userId: 'user-1',
      email: 'a@b.co',
      emailVerified: true,
      expiresAt: '2030-01-01T00:00:00.000Z',
      username: 'khaled',
    };
    h.guest = null;
    render(<TabsLayout />);
    expect(await screen.findByTestId('tabs')).toBeTruthy();
    expect(screen.queryByTestId('redirect')).toBeNull();
  });

  it('renders the tabs for a guest, and sends nobody to sign-in on the way', async () => {
    h.session = null;
    h.guest = { startedAt: '2026-12-15T00:00:00.000Z' };
    render(<TabsLayout />);
    expect(await screen.findByTestId('tabs')).toBeTruthy();
    expect(h.redirects).toEqual([]);
  });
});
