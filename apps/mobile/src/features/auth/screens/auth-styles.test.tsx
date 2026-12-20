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
      onLayout: _onLayout,
      ...rest
    }: {
      style?: unknown;
      className?: string;
      children?: unknown;
      testID?: string;
      onLayout?: unknown;
    }) => (
      // onLayout is dropped: jsdom has no layout to report (issue 142).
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
    // Verify-email compacts its header while the keyboard is open on a
    // short device (142); the guard renders the tall, closed state.
    Keyboard: {
      addListener: () => ({ remove: () => undefined }),
    },
    Dimensions: {
      get: () => ({ width: 411, height: 914 }),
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
vi.mock('../../../i18n/use-translation', async () => {
  const { createTranslator } = await import('../../../i18n/translate');
  return { useTranslation: () => createTranslator('en') };
});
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
  it('builds the sign-up screen from the design kit instead of the class layer (#106)', () => {
    render(<SignUpScreen />);
    // #106 replaced the class-layer layout with the mockup's, the same move
    // #105 made for sign-in: the guard that matters is that the kit is what
    // it renders through, not which class strings it carries. Its full
    // structure, behaviours and failure paths are asserted in
    // sign-up-screen.test.tsx; this keeps the house-style guard honest by
    // failing if the screen falls back to bare text.
    expect(screen.getByTestId('signup-hero')).toBeDefined();
    expect(screen.getByTestId('signup-segments')).toBeDefined();
    expect(screen.getByText('Create Your Account')).toBeDefined();
    const field = screen.getByLabelText('Email address');
    // #250: h-11 is the 44pt field height, on the class layer.
    expect(field.className).toContain('h-11');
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
    // #250: h-11 is the 44pt field height, on the class layer.
    expect(field.className).toContain('h-11');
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
    // #250: h-11 the 44pt height, rounded-md radius.md 12, on the class layer.
    expect(field.className).toContain('h-11');
    expect(field.className).toContain('rounded-md');

    // #250: kit button geometry is on the class layer — h-12 the 48pt
    // height, rounded-pill radius.pill 999.
    const submit = screen.getByTestId('forgot-submit');
    expect(submit.className).toContain('h-12');
    expect(submit.className).toContain('rounded-pill');

    const link = screen.getByText('Back to Sign In');
    const linkStyle = JSON.parse(link.dataset.style as string);
    expect(linkStyle.fontSize).toBe(15);
    expect(linkStyle.fontWeight).toBe('600');
  });

  it('builds the verify-email screen from the design kit to the mockup geometry (#108)', async () => {
    render(<VerifyEmailScreen />);

    // The surface the screen itself owns: a centred column, xl padding, lg
    // gap, and the device top inset on top of the padding (mocked inset 24 +
    // spacing.xl 24). It is a scroll container's content now, not the screen
    // root, because a small phone with the keyboard open clips this column and
    // the primary goes with it (issue 139). `flexGrow: 1` keeps the tall-device
    // composition centred while letting a short window scroll.
    const title = await screen.findByText('Verify Your Email');
    const container = title.parentElement as HTMLElement;
    const containerStyle = JSON.parse(container.dataset.style as string);
    expect(containerStyle.flexGrow).toBe(1);
    expect(containerStyle.padding).toBe(24);
    expect(containerStyle.paddingTop).toBe(48);
    expect(containerStyle.gap).toBe(16);
    expect(containerStyle.alignItems).toBe('center');
    expect(containerStyle.justifyContent).toBe('center');

    // The tinted square holding the brand mark: 64pt, radius lg, themed fill.
    const square = container.firstElementChild as HTMLElement;
    const squareStyle = JSON.parse(square.dataset.style as string);
    expect(squareStyle.width).toBe(64);
    expect(squareStyle.height).toBe(64);
    expect(squareStyle.borderRadius).toBe(16);
    expect(squareStyle.backgroundColor).toBeTruthy();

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
    // #250: flex-row and gap-2 (the 8pt gap) on the class layer.
    expect(otpRow.className).toContain('flex-row');
    expect(otpRow.className).toContain('gap-2');
    for (let digit = 1; digit <= 6; digit += 1) {
      const box = screen.getByLabelText(`Digit ${digit} of 6`);
      const boxStyle = JSON.parse(box.dataset.style as string);
      expect(boxStyle.width).toBe(48);
      // #250: h-14 the 56pt height, rounded-md radius.md 12, bg-muted
      // fill and a border role, on the class layer.
      expect(box.className).toContain('h-14');
      expect(box.className).toContain('rounded-md');
      expect(box.className).toContain('bg-muted');
      expect(box.className).toMatch(/border-(primary|border)/);
      expect(boxStyle.fontSize).toBe(24);
      expect(boxStyle.fontWeight).toBe('700');
      expect(boxStyle.color).toBe(titleStyle.color);
    }

    // Kit buttons: 48pt pills, button type role on the labels.
    for (const [testId, label] of [
      ['verify-submit', 'Verify'],
      ['verify-continue', 'Continue to App'],
    ] as const) {
      // #250: h-12/rounded-pill carry the 48pt pill (the outline continue
      // takes its 48 as a caller height prop, so it stays a style object);
      // the fill is a bg-* class.
      const button = screen.getByTestId(testId);
      const height48 =
        button.className.includes('h-12') ||
        JSON.parse(button.dataset.style as string).height === 48;
      expect(height48).toBe(true);
      expect(button.className).toContain('rounded-pill');
      expect(button.className).toMatch(/bg-(primary|muted|transparent)/);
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
