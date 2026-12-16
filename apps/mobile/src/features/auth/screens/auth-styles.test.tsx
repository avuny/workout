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
 * sneaks back in. Sign-in is the second screen on the layer (#65, named by
 * agent-011), guarded the same way. It proves the classes are applied, not
 * how they look on a device; the captures at the exact head are the visual
 * evidence.
 */
const h = vi.hoisted(() => ({ replace: vi.fn(), push: vi.fn() }));

vi.mock('expo', () => ({ requireNativeModule: () => ({}), requireOptionalNativeModule: () => null }));
vi.mock('../../db/client', () => ({ getLocalDb: async () => ({}) }));
vi.mock('expo-sqlite', () => ({ openDatabaseSync: () => ({ execSync() {}, prepareSync: () => ({ executeSync() {}, allSync: () => [], getSync: () => null }) }) }));
vi.mock('expo-secure-store', () => ({ getItemAsync: async () => null, setItemAsync: async () => undefined, deleteItemAsync: async () => undefined }));
vi.mock('expo-router', () => ({ useRouter: () => ({ replace: h.replace, push: h.push }), useLocalSearchParams: () => ({}) }));
vi.mock('react-native', () => {
  // Flattened, because the app's Text/View merge className-derived style with
  // the style prop into an array and react-dom cannot set an array as style.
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
    View: ({
      style,
      className,
      children,
      testID,
      ...rest
    }: {
      style?: unknown;
      className?: string;
      children?: unknown;
      testID?: string;
    }) => (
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
      <span className={className} role={accessibilityRole} data-style={JSON.stringify(flatten(style))} {...(rest as object)}>
        {children as never}
      </span>
    ),
    Image: ({ accessibilityLabel }: { accessibilityLabel?: string }) => <span aria-label={accessibilityLabel} />,
    ActivityIndicator: () => <span data-testid="spinner" />,
    TextInput: ({ style, className, accessibilityLabel, onChangeText, ...rest }: {
      style?: unknown;
      className?: string;
      accessibilityLabel?: string;
      onChangeText?: (text: string) => void;
    }) => (
      <input
        className={className}
        aria-label={accessibilityLabel}
        data-style={JSON.stringify(flatten(style))}
        onChange={(event) => onChangeText?.(event.target.value)}
        {...(rest as object)}
      />
    ),
    Pressable: ({
      onPress,
      className,
      style,
      children,
      testID,
      ...rest
    }: {
      onPress?: () => void;
      className?: string;
      style?: unknown;
      children?: unknown;
      testID?: string;
    }) => (
      <button
        className={className}
        data-testid={testID}
        onClick={onPress}
        data-style={JSON.stringify(
          typeof style === 'function'
            ? (style as (s: { pressed: boolean }) => unknown)({ pressed: false })
            : flatten(style),
        )}
        {...(rest as object)}
      >
        {children as never}
      </button>
    ),
    StyleSheet: { create: (styles: unknown) => styles },
  };
});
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

const { default: SignUpScreen } = await import('../../../../app/(auth)/sign-up');
const { default: SignInScreen } = await import('../../../../app/(auth)/sign-in');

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

  it('builds the sign-in screen from the design kit instead of the legacy auth styles', async () => {
    render(<SignInScreen />);
    // #105 replaced the class-layer layout with the mockup's: the screen now
    // composes the kit, so the guard that matters is that the kit is what it
    // renders through, not which class strings it carries. Its full structure,
    // its behaviours and its failure paths are asserted in
    // sign-in-screen.test.tsx; this keeps the house-style guard honest by
    // failing if the screen falls back to bare text.
    expect(await screen.findByTestId('login-hero')).toBeDefined();
    expect(screen.getByTestId('login-segments')).toBeDefined();
    expect(screen.getByText('Welcome Back')).toBeDefined();
    const field = screen.getByLabelText('Email or Username');
    expect(JSON.parse(field.dataset.style as string).height).toBe(44);
  });
});
