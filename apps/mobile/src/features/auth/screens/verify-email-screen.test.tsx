/**
 * @vitest-environment jsdom
 */
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

(globalThis as { __DEV__?: boolean }).__DEV__ = false;

/**
 * #108 (U5): Verify Your Email composed from the kit. These tests drive the
 * real screen through the brief's acceptance list: typed, pasted and
 * backspace-corrected codes; the resend countdown untappable before zero,
 * tappable after, and surviving a background/foreground; wrong and expired
 * codes keeping the typed digits; Continue to App disabled until
 * verification succeeds; and the network-error paths. The clock is driven,
 * never waited on.
 */
const h = vi.hoisted(() => ({
  replace: vi.fn(),
  push: vi.fn(),
  verifyEmailOtp: vi.fn(),
  resendEmailOtp: vi.fn(),
  params: {} as Record<string, string>,
  appStateHandler: null as ((state: string) => void) | null,
  keyboardHandlers: {} as Record<string, () => void>,
  screenHeight: 914,
}));

vi.mock('expo-router', () => ({
  useRouter: () => ({ replace: h.replace, push: h.push }),
  useLocalSearchParams: () => h.params,
}));
vi.mock('react-native', async () => {
  const React = await import('react');
  type AnyProps = Record<string, unknown> & { style?: unknown; children?: unknown };
  const box = (tag: 'div' | 'span') =>
    ({ style, contentContainerStyle, children, ...rest }: AnyProps & { contentContainerStyle?: unknown }) => {
      const Tag = tag;
      const { accessibilityRole, accessibilityLabel, testID, onLayout, ...domRest } = rest as Record<
        string,
        unknown
      >;
      void onLayout;
      return (
        <Tag
          data-style={JSON.stringify(style)}
          data-content-style={JSON.stringify(contentContainerStyle)}
          data-testid={testID as string}
          data-role={accessibilityRole as string}
          aria-label={accessibilityLabel as string}
          {...(domRest as object)}
        >
          {children as never}
        </Tag>
      );
    };
  return {
    View: box('div'),
    Text: box('span'),
    // The screen scrolls so a small phone can still see the boxes and the
    // primary with the keyboard open (issue 139). The mock renders it as a
    // plain container: what matters in jsdom is that the children are there.
    ScrollView: box('div'),
    Image: ({ accessibilityLabel }: { accessibilityLabel?: string }) => (
      <span aria-label={accessibilityLabel} data-testid="brand-mark-image" />
    ),
    TextInput: React.forwardRef(
      (
        {
          style,
          accessibilityLabel,
          onChangeText,
          onFocus,
          onBlur,
          onKeyPress,
          value,
        }: AnyProps,
        ref: React.Ref<HTMLInputElement>,
      ) => (
        <input
          ref={ref}
          aria-label={accessibilityLabel as string}
          data-style={JSON.stringify(style)}
          onChange={(event) =>
            (onChangeText as ((text: string) => void) | undefined)?.(event.target.value)
          }
          onFocus={onFocus as never}
          onBlur={onBlur as never}
          onKeyDown={(event) =>
            (onKeyPress as ((e: { nativeEvent: { key: string } }) => void) | undefined)?.({
              nativeEvent: { key: event.key },
            })
          }
          value={(value as string) ?? ''}
        />
      ),
    ),
    Pressable: ({
      onPress,
      children,
      style,
      disabled,
      accessibilityState,
      accessibilityRole,
      accessibilityLabel,
      testID,
    }: {
      onPress?: () => void;
      children?: unknown;
      style?: unknown;
      disabled?: boolean;
      accessibilityState?: unknown;
      accessibilityRole?: string;
      accessibilityLabel?: string;
      testID?: string;
    }) => (
      <button
        type="button"
        data-testid={testID}
        disabled={disabled}
        onClick={disabled ? undefined : onPress}
        data-style={JSON.stringify(
          typeof style === 'function' ? style({ pressed: false }) : style,
        )}
        data-state={JSON.stringify(accessibilityState)}
        data-role={accessibilityRole}
        aria-label={accessibilityLabel}
      >
        {children as never}
      </button>
    ),
    StyleSheet: { create: (styles: unknown) => styles },
    ActivityIndicator: () => <span data-testid="spinner" />,
    useColorScheme: () => 'light',
    AppState: {
      addEventListener: (_event: string, handler: (state: string) => void) => {
        h.appStateHandler = handler;
        return { remove: () => undefined };
      },
    },
    Keyboard: {
      addListener: (event: string, handler: () => void) => {
        h.keyboardHandlers[event] = handler;
        return { remove: () => undefined };
      },
    },
    Dimensions: {
      get: () => ({ width: 320, height: h.screenHeight }),
    },
  };
});
vi.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 24, bottom: 0, left: 0, right: 0 }),
}));
vi.mock('../lib/session', () => ({
  expoSecureTokenStore: async () => ({ get: async () => 'token-1' }),
}));
vi.mock('../api/register', () => ({
  verifyEmailOtp: h.verifyEmailOtp,
  resendEmailOtp: h.resendEmailOtp,
}));

const { default: VerifyEmailScreen } = await import('./verify-email-screen');

const BASE = new Date('2027-01-01T00:00:00.000Z').getTime();

function setParams(overrides: Record<string, string> = {}) {
  h.params = {
    challengeId: 'challenge-1',
    email: 'alex@avuny.fit',
    emailSent: '1',
    resendAvailableAt: new Date(BASE + 42_000).toISOString(),
    ...overrides,
  };
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.useRealTimers();
  h.appStateHandler = null;
  h.keyboardHandlers = {};
  h.screenHeight = 914;
});

describe('verify-email screen (#108)', () => {
  it('renders the mockup: brand mark, title, addressed subtitle, six boxes, countdown', () => {
    vi.useFakeTimers();
    vi.setSystemTime(BASE);
    setParams();
    render(<VerifyEmailScreen />);

    expect(screen.getByLabelText('Avuny Workout')).toBeTruthy();
    expect(screen.getByText('Verify Your Email')).toBeTruthy();
    expect(
      screen.getByText('We sent a 6-digit verification code to alex@avuny.fit'),
    ).toBeTruthy();
    expect(screen.getAllByLabelText(/Digit \d of 6/)).toHaveLength(6);
    expect(screen.getByText('Resend Code (00:42)')).toBeTruthy();
    // Verify waits for a full code; Continue waits for verification itself.
    expect((screen.getByTestId('verify-submit') as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByTestId('verify-continue') as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByTestId('verify-resend') as HTMLButtonElement).disabled).toBe(true);
  });

  it('scrolls, so the boxes and the primary survive a keyboard that eats the screen (issue 139)', () => {
    // The failure this pins: on a 320x640 device the code boxes and the
    // primary sat under the on-screen keyboard, and the capture leg proved it
    // by failing to focus the field. A centred non-scrolling column cannot
    // recover from that - it clips instead. The screen must scroll, and a tap
    // on Verify while the keyboard is up must land on the button rather than
    // only dismissing the keyboard, which is what keyboardShouldPersistTaps
    // buys.
    setParams();
    render(<VerifyEmailScreen />);
    const scroll = screen.getByTestId('verify-scroll');
    expect(scroll.getAttribute('keyboardShouldPersistTaps')).toBe('handled');
    // The container grows to fill a tall screen (so the composition is
    // unchanged there) and is centred while it does.
    expect(JSON.parse(scroll.getAttribute('data-style') ?? '{}').flex).toBe(1);
    const container = JSON.parse(scroll.getAttribute('data-content-style') ?? '{}');
    expect(container.flexGrow).toBe(1);
    expect(container.justifyContent).toBe('center');
  });

  it('compacts the header while the keyboard is open on a short device (142)', () => {
    // The tile is decoration once typing starts; on a 640pt phone it and
    // the centred gaps push the boxes and the primary under the keyboard.
    // Compact drops the tile, tightens the gap and top-aligns, and closing
    // the keyboard returns the full composition.
    h.screenHeight = 640;
    setParams();
    render(<VerifyEmailScreen />);
    expect(screen.getByLabelText('Avuny Workout')).toBeTruthy();

    act(() => h.keyboardHandlers.keyboardDidShow());
    expect(screen.queryByLabelText('Avuny Workout')).toBeNull();
    expect(screen.getByText('Verify Your Email')).toBeTruthy();
    const container = JSON.parse(
      screen.getByTestId('verify-scroll').getAttribute('data-content-style') ?? '{}',
    );
    expect(container.justifyContent).toBe('flex-start');
    expect(container.gap).toBe(8);

    act(() => h.keyboardHandlers.keyboardDidHide());
    expect(screen.getByLabelText('Avuny Workout')).toBeTruthy();
  });

  it('keeps the full header with the keyboard open on a tall device (142)', () => {
    // The tall composition must not move: Android resizes the window for
    // the keyboard, so the short-device decision reads the screen height.
    h.screenHeight = 914;
    setParams();
    render(<VerifyEmailScreen />);
    act(() => h.keyboardHandlers.keyboardDidShow());
    expect(screen.getByLabelText('Avuny Workout')).toBeTruthy();
    const container = JSON.parse(
      screen.getByTestId('verify-scroll').getAttribute('data-content-style') ?? '{}',
    );
    expect(container.justifyContent).toBe('center');
  });

  it('says honestly when no code was sent', () => {
    setParams({ emailSent: '0', resendAvailableAt: new Date(0).toISOString() });
    render(<VerifyEmailScreen />);
    expect(screen.getByText(/Email delivery is not configured yet/)).toBeTruthy();
  });

  it('accepts a typed code digit by digit', () => {
    setParams({ resendAvailableAt: new Date(0).toISOString() });
    render(<VerifyEmailScreen />);
    '482915'.split('').forEach((digit, index) => {
      fireEvent.change(screen.getByLabelText(`Digit ${index + 1} of 6`), {
        target: { value: digit },
      });
    });
    expect((screen.getByTestId('verify-submit') as HTMLButtonElement).disabled).toBe(false);
  });

  it('spreads a pasted code across all six boxes and focuses the last', () => {
    setParams({ resendAvailableAt: new Date(0).toISOString() });
    render(<VerifyEmailScreen />);
    fireEvent.change(screen.getByLabelText('Digit 1 of 6'), { target: { value: '482915' } });
    '482915'.split('').forEach((digit, index) => {
      expect((screen.getByLabelText(`Digit ${index + 1} of 6`) as HTMLInputElement).value).toBe(
        digit,
      );
    });
    expect(document.activeElement).toBe(screen.getByLabelText('Digit 6 of 6'));
    expect((screen.getByTestId('verify-submit') as HTMLButtonElement).disabled).toBe(false);
  });

  it('corrects with backspace: clearing a box, then backspace steps to the previous box', () => {
    setParams({ resendAvailableAt: new Date(0).toISOString() });
    render(<VerifyEmailScreen />);
    fireEvent.change(screen.getByLabelText('Digit 1 of 6'), { target: { value: '482915' } });

    // The kit field is string-backed, so correction runs from the end:
    // clear the last box, backspace on the empty box steps to the previous
    // one, and the corrected digit lands back in the last box.
    const sixth = screen.getByLabelText('Digit 6 of 6') as HTMLInputElement;
    fireEvent.change(sixth, { target: { value: '' } });
    expect(sixth.value).toBe('');
    expect((screen.getByTestId('verify-submit') as HTMLButtonElement).disabled).toBe(true);

    fireEvent.keyDown(sixth, { key: 'Backspace' });
    expect(document.activeElement).toBe(screen.getByLabelText('Digit 5 of 6'));

    fireEvent.change(sixth, { target: { value: '7' } });
    expect(sixth.value).toBe('7');
    expect((screen.getByTestId('verify-submit') as HTMLButtonElement).disabled).toBe(false);
  });

  it('keeps the typed digits on a wrong code, then one corrected digit verifies', async () => {
    setParams({ resendAvailableAt: new Date(0).toISOString() });
    h.verifyEmailOtp
      .mockResolvedValueOnce({ ok: false, code: 'OTP_INVALID', message: 'That code is not right.' })
      .mockResolvedValueOnce({ ok: true, data: { ok: true } });
    render(<VerifyEmailScreen />);
    fireEvent.change(screen.getByLabelText('Digit 1 of 6'), { target: { value: '482915' } });
    fireEvent.click(screen.getByTestId('verify-submit'));

    expect(
      await screen.findByText('The code is incorrect. Please try again.'),
    ).toBeTruthy();
    '482915'.split('').forEach((digit, index) => {
      expect((screen.getByLabelText(`Digit ${index + 1} of 6`) as HTMLInputElement).value).toBe(
        digit,
      );
    });
    // Still unverified, so Continue stays disabled.
    expect((screen.getByTestId('verify-continue') as HTMLButtonElement).disabled).toBe(true);
    expect(h.replace).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Digit 6 of 6'), { target: { value: '6' } });
    fireEvent.click(screen.getByTestId('verify-submit'));
    expect(await screen.findByText('Email verified.')).toBeTruthy();
    expect(h.verifyEmailOtp).toHaveBeenLastCalledWith('token-1', 'challenge-1', '482916');

    const continueButton = screen.getByTestId('verify-continue') as HTMLButtonElement;
    expect(continueButton.disabled).toBe(false);
    fireEvent.click(continueButton);
    expect(h.replace).toHaveBeenCalledWith('/(tabs)/workout');
  });

  it('keeps the typed digits on an expired code', async () => {
    setParams({ resendAvailableAt: new Date(0).toISOString() });
    h.verifyEmailOtp.mockResolvedValue({
      ok: false,
      code: 'OTP_EXPIRED',
      message: 'That code has expired. Resend a new one.',
    });
    render(<VerifyEmailScreen />);
    fireEvent.change(screen.getByLabelText('Digit 1 of 6'), { target: { value: '482915' } });
    fireEvent.click(screen.getByTestId('verify-submit'));

    expect(await screen.findByText(/This code has expired/)).toBeTruthy();
    expect((screen.getByLabelText('Digit 1 of 6') as HTMLInputElement).value).toBe('4');
    expect((screen.getByLabelText('Digit 6 of 6') as HTMLInputElement).value).toBe('5');
    expect((screen.getByTestId('verify-continue') as HTMLButtonElement).disabled).toBe(true);
  });

  it('surfaces a network error on verify without clearing the code', async () => {
    setParams({ resendAvailableAt: new Date(0).toISOString() });
    h.verifyEmailOtp.mockResolvedValue({
      ok: false,
      code: 'NETWORK',
      message: 'Could not reach the server. You can keep using the app locally and retry later.',
    });
    render(<VerifyEmailScreen />);
    fireEvent.change(screen.getByLabelText('Digit 1 of 6'), { target: { value: '482915' } });
    fireEvent.click(screen.getByTestId('verify-submit'));

    expect(await screen.findByText(/Could not reach the server/)).toBeTruthy();
    expect((screen.getByLabelText('Digit 6 of 6') as HTMLInputElement).value).toBe('5');
  });

  it('cannot resend before the timer reaches zero, and can after it', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(BASE);
    setParams();
    h.resendEmailOtp.mockResolvedValue({
      ok: true,
      data: {
        otp: {
          challengeId: 'challenge-2',
          expiresAt: new Date(BASE + 600_000).toISOString(),
          resendAvailableAt: new Date(BASE + 102_000).toISOString(),
        },
        verificationEmailSent: true,
      },
    });
    render(<VerifyEmailScreen />);

    fireEvent.click(screen.getByTestId('verify-resend'));
    expect(h.resendEmailOtp).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(42_000);
    });
    expect(screen.getByText('Resend Code')).toBeTruthy();
    const resend = screen.getByTestId('verify-resend') as HTMLButtonElement;
    expect(resend.disabled).toBe(false);

    fireEvent.click(resend);
    await act(async () => undefined);
    expect(h.resendEmailOtp).toHaveBeenCalledWith('token-1');
    // The new challenge restarts the countdown from its own instant.
    expect(screen.getByText('Resend Code (01:00)')).toBeTruthy();
  });

  it('surfaces a network error on resend after the timer', async () => {
    setParams({ resendAvailableAt: new Date(0).toISOString() });
    h.resendEmailOtp.mockResolvedValue({
      ok: false,
      code: 'NETWORK',
      message: 'Could not reach the server. You can keep using the app locally and retry later.',
    });
    render(<VerifyEmailScreen />);
    fireEvent.click(screen.getByTestId('verify-resend'));
    expect(await screen.findByText(/Could not reach the server/)).toBeTruthy();
  });

  it('countdown survives background and foreground because it reads the clock', () => {
    vi.useFakeTimers();
    vi.setSystemTime(BASE);
    setParams();
    render(<VerifyEmailScreen />);
    expect(screen.getByText('Resend Code (00:42)')).toBeTruthy();

    // Backgrounded: intervals are throttled, so only the clock moves.
    act(() => {
      h.appStateHandler?.('background');
    });
    vi.setSystemTime(BASE + 30_000);
    act(() => {
      h.appStateHandler?.('active');
    });
    expect(screen.getByText('Resend Code (00:12)')).toBeTruthy();

    vi.setSystemTime(BASE + 50_000);
    act(() => {
      h.appStateHandler?.('active');
    });
    expect(screen.getByText('Resend Code')).toBeTruthy();
    expect((screen.getByTestId('verify-resend') as HTMLButtonElement).disabled).toBe(false);
  });

  it('verifies against the challenge a resend issued', async () => {
    setParams({ resendAvailableAt: new Date(0).toISOString() });
    h.resendEmailOtp.mockResolvedValue({
      ok: true,
      data: {
        otp: {
          challengeId: 'challenge-2',
          expiresAt: new Date(BASE + 600_000).toISOString(),
          resendAvailableAt: new Date(0).toISOString(),
        },
        verificationEmailSent: true,
      },
    });
    h.verifyEmailOtp.mockResolvedValue({ ok: true, data: { ok: true } });
    render(<VerifyEmailScreen />);
    fireEvent.click(screen.getByTestId('verify-resend'));
    await waitFor(() => expect(h.resendEmailOtp).toHaveBeenCalled());

    fireEvent.change(screen.getByLabelText('Digit 1 of 6'), { target: { value: '111111' } });
    fireEvent.click(screen.getByTestId('verify-submit'));
    expect(await screen.findByText('Email verified.')).toBeTruthy();
    expect(h.verifyEmailOtp).toHaveBeenCalledWith('token-1', 'challenge-2', '111111');
  });
});
