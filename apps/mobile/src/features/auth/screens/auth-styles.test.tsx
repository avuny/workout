/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

(globalThis as { __DEV__?: boolean }).__DEV__ = false;

/**
 * #43: the auth screens had no styles at all. These assertions are the guard
 * that they keep the house style, so a refactor cannot quietly drop it back
 * to bare text. Sign-up is the first screen on the uniwind class layer (#65
 * screen migration): its guard now pins the semantic-role class strings
 * carrying the same spacing/type values `authStyles` had (p-6 = spacing.xl,
 * gap-3 = spacing.md, text-2xl = type.heading), and that no inline style
 * sneaks back in. Sign-in is the second screen on the layer and
 * forgot-password the third (#65, named by agent-011), guarded the same way. It proves the classes are applied, not
 * how they look on a device; the captures at the exact head are the visual
 * evidence.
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
  Pressable: ({ onPress, className, style, children }: { onPress?: () => void; className?: string; style?: never; children?: unknown }) => (
    <button className={className} onClick={onPress} style={style}>{children as never}</button>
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
vi.mock('../lib/saved-accounts', () => ({
  accountLabel: vi.fn(),
  forgetAccount: vi.fn(),
  listSavedAccounts: vi.fn(async () => []),
  prefillIdentifier: vi.fn(),
  rememberAccount: vi.fn(),
}));
vi.mock('../../onboarding/slide-carousel', () => ({ OnboardingCarousel: () => null }));
vi.mock('../lib/guest', () => ({ expoGuestStore: vi.fn(), startGuestSession: vi.fn() }));
vi.mock('../api/sign-in', () => ({ signInWithEmail: vi.fn() }));
vi.mock('../api/forgot-password', () => ({ requestPasswordReset: vi.fn(), resetPasswordWithCode: vi.fn() }));

const { default: SignUpScreen } = await import('../../../../app/(auth)/sign-up');
const { default: SignInScreen } = await import('../../../../app/(auth)/sign-in');
const { default: ForgotPasswordScreen } = await import('../../../../app/(auth)/forgot-password');

afterEach(() => cleanup());

describe('auth screens use the house style (#43)', () => {
  it('lays the sign-up screen out on the class layer with the shared spacing and heading size', async () => {
    render(<SignUpScreen />);
    const heading = await screen.findByText('Create account');
    expect(heading.className).toContain('text-2xl');
    expect(heading.className).toContain('font-bold');
    expect(heading.className).toContain('text-foreground');
    expect(heading.getAttribute('style')).toBeNull();

    const container = heading.parentElement as HTMLElement;
    expect(container.className).toContain('flex-1');
    expect(container.className).toContain('bg-background');
    expect(container.className).toContain('p-6');
    expect(container.className).toContain('gap-3');
    expect(container.getAttribute('style')).toBeNull();

    for (const placeholder of ['Email', 'Username', 'Password (at least 8 characters)']) {
      const input = screen.getByPlaceholderText(placeholder);
      expect(input.className).toContain('border-b');
      expect(input.className).toContain('border-muted-foreground');
      expect(input.className).toContain('text-foreground');
      expect(input.getAttribute('style')).toBeNull();
    }
  });

  it('lays the sign-in screen out on the class layer with the shared spacing and heading size', async () => {
    render(<SignInScreen />);
    const [heading, buttonLabel] = await screen.findAllByText('Sign in');
    expect(heading.className).toContain('text-2xl');
    expect(heading.className).toContain('font-bold');
    expect(heading.className).toContain('text-foreground');
    expect(heading.getAttribute('style')).toBeNull();

    const container = heading.parentElement as HTMLElement;
    expect(container.className).toContain('flex-1');
    expect(container.className).toContain('bg-background');
    expect(container.className).toContain('p-6');
    expect(container.className).toContain('gap-3');
    expect(container.getAttribute('style')).toBeNull();

    for (const placeholder of ['Email or username', 'Password']) {
      const input = screen.getByPlaceholderText(placeholder);
      expect(input.className).toContain('border-b');
      expect(input.className).toContain('border-muted-foreground');
      expect(input.className).toContain('py-2');
      expect(input.className).toContain('text-sm');
      expect(input.className).toContain('text-foreground');
      expect(input.getAttribute('style')).toBeNull();
    }

    expect(buttonLabel.className).toContain('text-[17px]');
    expect(buttonLabel.className).toContain('font-semibold');
    expect(buttonLabel.className).toContain('text-foreground');
    const button = buttonLabel.parentElement as HTMLElement;
    expect(button.className).toContain('items-center');
    expect(button.className).toContain('py-3');
    expect(button.getAttribute('style')).toBeNull();

    for (const label of ['Forgot password', 'Create account', 'Use without an account']) {
      const linkLabel = screen.getByText(label);
      expect(linkLabel.className).toContain('text-sm');
      expect(linkLabel.className).toContain('text-muted-foreground');
      expect(linkLabel.getAttribute('style')).toBeNull();
      const link = linkLabel.parentElement as HTMLElement;
      expect(link.className).toContain('items-center');
      expect(link.className).toContain('py-2');
      expect(link.getAttribute('style')).toBeNull();
    }

    const body = screen.getByText(/Without an account everything stays/);
    expect(body.className).toContain('text-sm');
    expect(body.className).toContain('text-muted-foreground');
    expect(body.getAttribute('style')).toBeNull();
  });

  it('lays the forgot-password screen out on the class layer with the shared spacing and heading size', async () => {
    render(<ForgotPasswordScreen />);
    const heading = await screen.findByText('Forgot password');
    expect(heading.className).toContain('text-2xl');
    expect(heading.className).toContain('font-bold');
    expect(heading.className).toContain('text-foreground');
    expect(heading.getAttribute('style')).toBeNull();

    const container = heading.parentElement as HTMLElement;
    expect(container.className).toContain('flex-1');
    expect(container.className).toContain('bg-background');
    expect(container.className).toContain('p-6');
    expect(container.className).toContain('gap-3');
    expect(container.getAttribute('style')).toBeNull();

    const body = screen.getByText(/Enter your email or username/);
    expect(body.className).toContain('text-sm');
    expect(body.className).toContain('text-muted-foreground');
    expect(body.getAttribute('style')).toBeNull();

    const input = screen.getByPlaceholderText('Email or username');
    expect(input.className).toContain('border-b');
    expect(input.className).toContain('border-muted-foreground');
    expect(input.className).toContain('py-2');
    expect(input.className).toContain('text-sm');
    expect(input.className).toContain('text-foreground');
    expect(input.getAttribute('style')).toBeNull();

    const buttonLabel = screen.getByText('Send reset code');
    expect(buttonLabel.className).toContain('text-[17px]');
    expect(buttonLabel.className).toContain('font-semibold');
    expect(buttonLabel.className).toContain('text-foreground');
    expect(buttonLabel.getAttribute('style')).toBeNull();
    const button = buttonLabel.parentElement as HTMLElement;
    expect(button.className).toContain('items-center');
    expect(button.className).toContain('py-3');
    expect(button.getAttribute('style')).toBeNull();

    const linkLabel = screen.getByText('Back to sign in');
    expect(linkLabel.className).toContain('text-sm');
    expect(linkLabel.className).toContain('text-muted-foreground');
    expect(linkLabel.getAttribute('style')).toBeNull();
    const link = linkLabel.parentElement as HTMLElement;
    expect(link.className).toContain('items-center');
    expect(link.className).toContain('py-2');
    expect(link.getAttribute('style')).toBeNull();
  });
});
