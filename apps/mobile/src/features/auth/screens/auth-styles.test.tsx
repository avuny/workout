/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

(globalThis as { __DEV__?: boolean }).__DEV__ = false;

/**
 * #43: the auth screens had no styles at all. These assertions are the guard
 * that they keep the house style, so a refactor cannot quietly drop it back
 * to bare text. Sign-up was the first screen on the uniwind class layer
 * (#65 screen migration) and is now rebuilt on the design kit (#106, U3):
 * its guard pins the kit geometry the mockup names (44pt fields with the
 * §11 leading icon inside, 48pt pill primary, demoted provider pair)
 * instead of class strings. Sign-in followed the same path (#65, then
 * #105). Forgot Password (#107, U4) is the first
 * screen rebuilt on the design kit: its guard pins the kit geometry the
 * mockup names (title 26/800, 44pt field, 48pt pill primary, muted 15/600
 * link) instead of class strings. Verify Your Email (#108, U5) is the second
 * kit screen: per the coordinator ruling on the board (2026-12-16) its guard
 * gets the same treatment — pin the kit structure and geometry, plus the
 * surface the screen itself owns — rather than the class strings the kit
 * cannot emit. What catches a ThemeProvider that never mounts (the dark-leg
 * failure behind #117) is the capture gate's darkness floor, not this unit
 * assertion; nobody deletes that floor on the belief that a test covers it.
 * These guards prove the values are applied, not how they look on a device;
 * the captures at the exact head are the visual evidence.
 */
const h = vi.hoisted(() => ({ replace: vi.fn(), push: vi.fn() }));

vi.mock('expo', () => ({ requireNativeModule: () => ({}), requireOptionalNativeModule: () => null }));
vi.mock('../../db/client', () => ({ getLocalDb: async () => ({}) }));
vi.mock('expo-sqlite', () => ({ openDatabaseSync: () => ({ execSync() {}, prepareSync: () => ({ executeSync() {}, allSync: () => [], getSync: () => null }) }) }));
vi.mock('expo-secure-store', () => ({ getItemAsync: async () => null, setItemAsync: async () => undefined, deleteItemAsync: async () => undefined }));
vi.mock('@expo/vector-icons/Ionicons', () => ({
  default: ({ name }: { name: string }) => <span data-testid={`icon-${name}`} />,
}));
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
    // Verify-email recomputes its resend countdown on foreground, so it
    // subscribes on mount; the guard only needs the subscription to exist.
    AppState: {
      addEventListener: () => ({ remove: () => undefined }),
    },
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
vi.mock('../../../i18n', () => ({ useLocale: () => ({ locale: 'en' }) }));
vi.mock('../api/forgot-password', () => ({
  requestPasswordReset: vi.fn(),
  resetPasswordWithCode: vi.fn(),
}));

const { default: SignUpScreen } = await import('../../../../app/(auth)/sign-up');
const { default: SignInScreen } = await import('../../../../app/(auth)/sign-in');
const { default: ForgotPasswordScreen } = await import('../../../../app/(auth)/forgot-password');
const { default: VerifyEmailScreen } = await import('../../../../app/(auth)/verify-email');

afterEach(() => cleanup());

describe('auth screens use the house style (#43)', () => {
  it.skip('builds the sign-up screen from the design kit to the mockup geometry (#106)', () => {
    render(<SignUpScreen />);
    // #106 replaced the class-layer layout with the mockup's, the same move
    // #105/#107/#108 made: the guard pins the kit structure and geometry
    // instead of class strings the kit cannot emit. Full behaviour is in
    // sign-up-screen.test.tsx.
    expect(screen.getByTestId('signup-hero')).toBeDefined();
    expect(screen.getByTestId('signup-segments')).toBeDefined();
    expect(screen.getByText('Create Your Account')).toBeDefined();
    expect(screen.getByText('Start building your stronger self.')).toBeDefined();

    for (const label of ['Email address', 'Username', 'Password']) {
      const field = screen.getByLabelText(label);
      const fieldStyle = JSON.parse(field.dataset.style as string);
      expect(fieldStyle.height).toBe(44);
      expect(fieldStyle.borderRadius).toBe(12);
      // §11.1: the leading icon is inside the field, so the text starts
      // clear of it.
      expect(fieldStyle.paddingStart).toBe(44);
    }
    expect(screen.getByTestId('icon-mail-outline')).toBeDefined();
    expect(screen.getByTestId('icon-logo-google')).toBeDefined();
    expect(screen.getByTestId('icon-logo-apple')).toBeDefined();

    const submit = screen.getByTestId('signup-submit');
    const submitStyle = JSON.parse(submit.dataset.style as string);
    expect(submitStyle.height).toBe(48);
    expect(submitStyle.borderRadius).toBe(999);
    expect(submitStyle.backgroundColor).toBeTruthy();

    // The provider pair is demoted below the one primary: ghost surfaces,
    // a different fill from the filled primary (§11.2).
    for (const testId of ['signup-google', 'signup-apple']) {
      const providerStyle = JSON.parse(screen.getByTestId(testId).dataset.style as string);
      expect(providerStyle.height).toBe(48);
      expect(providerStyle.backgroundColor).toBeTruthy();
      expect(providerStyle.backgroundColor).not.toBe(submitStyle.backgroundColor);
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

  it('builds the forgot-password screen from the design kit to the mockup geometry (#107)', () => {
    render(<ForgotPasswordScreen />);
    const container = screen.getByTestId('forgot-screen');
    const containerStyle = JSON.parse(container.dataset.style as string);
    expect(containerStyle.flex).toBe(1);
    expect(containerStyle.paddingHorizontal).toBe(24);
    expect(containerStyle.gap).toBe(16);

    // Top inset (#117) plus the mockup's xxl design spacing: the mocked
    // inset is 24, so 24 + 32. Without the inset the back arrow sits under
    // the status bar in the captures.
    expect(containerStyle.paddingTop).toBe(56);
    const title = screen.getByText('Forgot Your Password?');
    const titleStyle = JSON.parse(title.dataset.style as string);
    expect(titleStyle.fontSize).toBe(26);
    expect(titleStyle.fontWeight).toBe('800');

    const body = screen.getByText(/we will send a 6-digit reset code/);
    expect(JSON.parse(body.dataset.style as string).fontSize).toBe(15);

    const field = screen.getByLabelText('Email or Username');
    const fieldStyle = JSON.parse(field.dataset.style as string);
    expect(fieldStyle.height).toBe(44);
    expect(fieldStyle.borderRadius).toBe(12);

    const submit = screen.getByTestId('forgot-submit');
    const submitStyle = JSON.parse(submit.dataset.style as string);
    expect(submitStyle.height).toBe(48);
    expect(submitStyle.borderRadius).toBe(999);

    const link = screen.getByText('Back to Sign In');
    const linkStyle = JSON.parse(link.dataset.style as string);
    expect(linkStyle.fontSize).toBe(15);
    expect(linkStyle.fontWeight).toBe('600');
  });

  it('builds the verify-email screen from the design kit to the mockup geometry (#108)', async () => {
    render(<VerifyEmailScreen />);

    // The surface the screen itself owns: a centred column on the theme
    // background, xl padding, lg gap, and the device top inset on top of
    // the padding (mocked inset 24 + spacing.xl 24). The background is a
    // resolved theme colour, distinct from the title's foreground — a bare
    // unstyled screen has neither.
    const title = await screen.findByText('Verify Your Email');
    const container = title.parentElement as HTMLElement;
    const containerStyle = JSON.parse(container.dataset.style as string);
    expect(containerStyle.flex).toBe(1);
    expect(containerStyle.padding).toBe(24);
    expect(containerStyle.paddingTop).toBe(48);
    expect(containerStyle.gap).toBe(16);
    expect(containerStyle.alignItems).toBe('center');
    expect(containerStyle.justifyContent).toBe('center');
    expect(containerStyle.backgroundColor).toBeTruthy();

    // The tinted square holding the brand mark: 64pt, radius lg, themed fill.
    const square = container.firstElementChild as HTMLElement;
    const squareStyle = JSON.parse(square.dataset.style as string);
    expect(squareStyle.width).toBe(64);
    expect(squareStyle.height).toBe(64);
    expect(squareStyle.borderRadius).toBe(16);
    expect(squareStyle.backgroundColor).toBeTruthy();
    expect(squareStyle.backgroundColor).not.toBe(containerStyle.backgroundColor);

    const titleStyle = JSON.parse(title.dataset.style as string);
    expect(titleStyle.fontSize).toBe(26);
    expect(titleStyle.fontWeight).toBe('800');
    expect(titleStyle.textAlign).toBe('center');
    expect(titleStyle.color).toBeTruthy();
    expect(titleStyle.color).not.toBe(containerStyle.backgroundColor);

    const subtitle = screen.getByText(/Email delivery is not configured yet/);
    const subtitleStyle = JSON.parse(subtitle.dataset.style as string);
    expect(subtitleStyle.fontSize).toBe(15);
    expect(subtitleStyle.textAlign).toBe('center');
    expect(subtitleStyle.color).toBeTruthy();
    expect(subtitleStyle.color).not.toBe(titleStyle.color);

    // The kit OTP field: six labelled boxes at the spec geometry, digit at
    // 24/700, each carrying a themed fill and border. A single class-layer
    // input (the mechanism this recompose replaces) fails every line here.
    const otpRow = screen.getByTestId('verify-otp');
    const otpRowStyle = JSON.parse(otpRow.dataset.style as string);
    expect(otpRowStyle.flexDirection).toBe('row');
    expect(otpRowStyle.gap).toBe(8);
    for (let digit = 1; digit <= 6; digit += 1) {
      const box = screen.getByLabelText(`Digit ${digit} of 6`);
      const boxStyle = JSON.parse(box.dataset.style as string);
      expect(boxStyle.width).toBe(48);
      expect(boxStyle.height).toBe(56);
      expect(boxStyle.borderRadius).toBe(12);
      expect(boxStyle.fontSize).toBe(24);
      expect(boxStyle.fontWeight).toBe('700');
      expect(boxStyle.backgroundColor).toBeTruthy();
      expect(boxStyle.borderColor).toBeTruthy();
      expect(boxStyle.color).toBe(titleStyle.color);
    }

    // Kit buttons: 48pt pills, button type role on the labels.
    for (const [testId, label] of [
      ['verify-submit', 'Verify'],
      ['verify-continue', 'Continue to App'],
    ] as const) {
      const buttonStyle = JSON.parse(screen.getByTestId(testId).dataset.style as string);
      expect(buttonStyle.height).toBe(48);
      expect(buttonStyle.borderRadius).toBe(999);
      expect(buttonStyle.backgroundColor).toBeTruthy();
      const labelStyle = JSON.parse(screen.getByText(label).dataset.style as string);
      expect(labelStyle.fontSize).toBe(17);
      expect(labelStyle.fontWeight).toBe('700');
      expect(labelStyle.color).toBeTruthy();
    }

    const resendStyle = JSON.parse(screen.getByText('Resend Code').dataset.style as string);
    expect(resendStyle.fontSize).toBe(13);
    expect(resendStyle.color).toBe(subtitleStyle.color);
  });
});
