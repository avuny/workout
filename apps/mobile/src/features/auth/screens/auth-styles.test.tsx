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
// The screens take their top inset from the device; the guard pins that the
// inset is applied, so the mock returns a fixed one (24 + spacing.xl = 48).
vi.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 24, bottom: 0, left: 0, right: 0 }),
}));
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
vi.mock('../api/register', () => ({
  registerWithEmail: vi.fn(),
  resendEmailOtp: vi.fn(),
  verifyEmailOtp: vi.fn(),
}));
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
const { default: VerifyEmailScreen } = await import('../../../../app/(auth)/verify-email');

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
    // The one inline style allowed on these screens: the device's top inset,
    // because the fixed p-6 cannot know it and the title sat under the clock.
    expect(JSON.parse(container.dataset.style as string)).toEqual({ paddingTop: 48 });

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
    expect(JSON.parse(container.dataset.style as string)).toEqual({ paddingTop: 48 });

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

  it('lays the verify-email screen out on the class layer, so it follows the scheme', async () => {
    render(<VerifyEmailScreen />);
    const heading = await screen.findByText('Verify your email');
    expect(heading.className).toContain('text-2xl');
    expect(heading.className).toContain('font-bold');
    // text-foreground is the assertion that matters: it is the role that flips
    // with the resolved variant. On the static palette this screen kept a light
    // surface in the dark leg while its placeholder turned near-white, which is
    // what the captures showed and what this guard now pins.
    expect(heading.className).toContain('text-foreground');
    expect(heading.getAttribute('style')).toBeNull();

    const container = heading.parentElement as HTMLElement;
    expect(container.className).toContain('bg-background');
    expect(container.className).toContain('p-6');
    expect(container.className).toContain('gap-3');
    expect(JSON.parse(container.dataset.style as string)).toEqual({ paddingTop: 48 });

    const input = screen.getByPlaceholderText('6-digit code');
    expect(input.className).toContain('border-muted-foreground');
    expect(input.className).toContain('text-foreground');
    expect(input.getAttribute('style')).toBeNull();

    const verifyLabel = screen.getByText('Verify');
    expect(verifyLabel.className).toContain('text-foreground');
    expect(verifyLabel.getAttribute('style')).toBeNull();

    const continueLabel = screen.getByText('Continue to app');
    expect(continueLabel.className).toContain('text-muted-foreground');
    expect(continueLabel.getAttribute('style')).toBeNull();
  });
});
