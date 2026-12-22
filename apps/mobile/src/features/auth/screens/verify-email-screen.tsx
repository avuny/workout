import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Dimensions, Keyboard, Pressable, ScrollView, View } from 'react-native';

import { Text } from '../../../../components/ui/text';
import { useTheme } from '../../../../components/ui/theme';
import { typeStyle } from '../../../../components/ui/type-scale';
import { BrandMark, OtpField, OutlineButton, PrimaryButton } from '../../../../components/ui/kit';
import { useTopInsetPadding } from '../../../../components/ui/screen-inset';
import { resendEmailOtp, verifyEmailOtp } from '../api/register';
import { expoSecureTokenStore } from '../lib/session';
import { authErrorMessage } from '../../../i18n/screen-copy';
import { useTranslation } from '../../../i18n/use-translation';

/**
 * Verify Your Email (U5, issue 108, mockup brief on the issue): the centred
 * tinted square holding the kit `BrandMark` (the mockup's blank square is
 * the designer's placeholder for it, not a blank to reproduce), the display
 * title, the subtitle naming the address the code went to, the kit
 * `OtpField`, a filled primary Verify, the muted resend countdown, and a
 * full-width ghost Continue to App.
 *
 * Colour path: kit composition only — every colour through `useTheme()`,
 * every size through `typeStyle()` or the kit's own geometry. No palette
 * class, no raw colour, no class layer inside this screen.
 *
 * Two behaviours worth knowing when reading this:
 * - The resend countdown is derived from the server's `resendAvailableAt`
 *   instant, never from a decrementing counter, so backgrounding the app
 *   cannot stretch or lose it: the tick recomputes from the clock, and
 *   returning to the foreground recomputes immediately.
 * - "Continue to App" is present but disabled until verification has
 *   succeeded, per the brief. That is a deliberate change from the old
 *   screen, where continuing was always available; the session itself is
 *   still issued at registration, so this gates the button, not local data.
 *
 * The address is live state: sign-up passes it as the `email` param when it
 * routes here. Until that lands (U3 owns the sign-up screen), the subtitle
 * names "your email" rather than inventing an address.
 */
export default function VerifyEmailScreen() {
  const router = useRouter();
  const theme = useTheme();
  const t = useTranslation();
  const topPadding = useTopInsetPadding();
  const params = useLocalSearchParams<{
    challengeId?: string;
    email?: string;
    emailSent?: string;
    resendAvailableAt?: string;
  }>();
  const [challengeId, setChallengeId] = useState(params.challengeId ?? '');
  const [emailSent, setEmailSent] = useState(params.emailSent === '1');
  const [resendAt, setResendAt] = useState(params.resendAvailableAt ?? '');
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [verified, setVerified] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  // Compact header (issue 142): on a short device the header takes about
  // 300 of the roughly 390pt above the keyboard, so the boxes clip at the
  // keyboard's edge and the primary sits below it. While the keyboard is
  // open on such a device the tile drops, the gaps tighten and the column
  // starts at the top instead of centring, which puts the boxes and the
  // primary in one frame; closing the keyboard returns the full
  // composition. The decision reads the screen height, not the window
  // height: Android resizes the window for the keyboard, so a tall phone
  // with the keyboard open reports a short window and would compact a
  // composition that must not move.
  const compact = keyboardOpen && Dimensions.get('screen').height <= 700;

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardOpen(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardOpen(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  const tick = useCallback(() => {
    const target = new Date(resendAt).getTime();
    setSecondsLeft(
      Number.isNaN(target) ? 0 : Math.max(0, Math.ceil((target - Date.now()) / 1000)),
    );
  }, [resendAt]);

  useEffect(() => {
    tick();
    const id = setInterval(tick, 1000);
    // A backgrounded app's interval is throttled or paused; the countdown
    // survives because it is recomputed from the stored instant on return,
    // not resumed from wherever the counter stopped.
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') tick();
    });
    return () => {
      clearInterval(id);
      subscription.remove();
    };
  }, [tick]);

  async function onVerify() {
    setBusy(true);
    setError(null);
    const tokens = await expoSecureTokenStore();
    const token = await tokens.get();
    if (!token) {
      setBusy(false);
      router.replace('/sign-in');
      return;
    }
    const result = await verifyEmailOtp(token, challengeId, code.trim());
    setBusy(false);
    if (!result.ok) {
      // Wrong or expired: the typed digits stay put so one digit can be
      // corrected instead of retyping the whole code.
      setError(authErrorMessage(t, result));
      return;
    }
    setVerified(true);
  }

  async function onResend() {
    if (secondsLeft > 0) return;
    setBusy(true);
    setError(null);
    const tokens = await expoSecureTokenStore();
    const token = await tokens.get();
    if (!token) {
      setBusy(false);
      router.replace('/sign-in');
      return;
    }
    const result = await resendEmailOtp(token);
    setBusy(false);
    if (!result.ok) {
      setError(authErrorMessage(t, result));
      return;
    }
    setChallengeId(result.data.otp.challengeId);
    setEmailSent(result.data.verificationEmailSent);
    setResendAt(result.data.otp.resendAvailableAt);
  }

  const countdown = `${String(Math.floor(secondsLeft / 60)).padStart(2, '0')}:${String(
    secondsLeft % 60,
  ).padStart(2, '0')}`;
  const resendDisabled = busy || secondsLeft > 0;

  return (
    <ScrollView
      // A small phone with the keyboard open leaves about 390pt of height, and
      // this screen's content is taller than that: the code boxes and the
      // primary end up under the keyboard, which is the state a user is in
      // exactly when they need to press Verify (issue 139). Scrolling is the
      // fix that keeps the tall-device composition untouched - flexGrow with
      // centred content looks identical when there is room, and becomes a
      // scrollable column when there is not.
      style={{ flex: 1, backgroundColor: theme.color.background }}
      contentContainerStyle={{
        flexGrow: 1,
        padding: theme.spacing.xl,
        paddingTop: compact ? topPadding.paddingTop - theme.spacing.lg : topPadding.paddingTop,
        gap: compact ? theme.spacing.sm : theme.spacing.lg,
        alignItems: 'center',
        justifyContent: compact ? 'flex-start' : 'center',
      }}
      // Without this the first tap on Verify only dismisses the keyboard, so
      // the button is reachable but not pressable while typing.
      keyboardShouldPersistTaps="handled"
      testID="verify-scroll"
    >
      {compact ? null : (
      <View
        style={{
          width: 64,
          height: 64,
          borderRadius: theme.radius.lg,
          backgroundColor: theme.color.primaryTint,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <BrandMark size={40} />
      </View>
      )}

      <Text
        style={{ ...typeStyle('title'), color: theme.color.foreground, textAlign: 'center' }}
      >
        {t('auth.verify.title')}
      </Text>

      <Text
        style={{ ...typeStyle('body'), color: theme.color.mutedForeground, textAlign: 'center' }}
      >
        {emailSent
          ? t('auth.verify.codeSentTo', { email: params.email ?? t('auth.verify.yourEmail') })
          : t('auth.verify.deliveryNotConfigured')}
      </Text>

      <OtpField
        value={code}
        digitLabel={(digit, total) => t('common.otpDigit', { digit, total })}
        onChange={setCode}
        testID="verify-otp"
      />

      {error ? (
        <Text
          accessibilityRole="alert"
          style={{ ...typeStyle('meta'), color: theme.color.destructive, textAlign: 'center' }}
        >
          {error}
        </Text>
      ) : null}

      {verified ? (
        <Text
          accessibilityRole="alert"
          style={{ ...typeStyle('meta'), color: theme.color.success, textAlign: 'center' }}
        >
          {t('auth.verify.verified')}
        </Text>
      ) : null}

      <View style={{ alignSelf: 'stretch' }}>
        <PrimaryButton
          title={busy ? t('auth.verify.verifying') : t('auth.verify.verify')}
          onPress={onVerify}
          disabled={busy || verified || code.trim().length !== 6}
          loading={busy}
          testID="verify-submit"
        />
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: resendDisabled }}
        disabled={resendDisabled}
        onPress={onResend}
        testID="verify-resend"
        style={{ paddingVertical: theme.spacing.sm, paddingHorizontal: theme.spacing.md }}
      >
        <Text style={{ ...typeStyle('meta'), color: theme.color.mutedForeground }}>
          {secondsLeft > 0 ? t('auth.verify.resendCountdown', { countdown }) : t('auth.verify.resendCode')}
        </Text>
      </Pressable>

      <View style={{ alignSelf: 'stretch' }}>
        {/* Outlined, not a second filled button: the standard's point 2 says a
            secondary action is text or outlined so it does not compete with the
            primary. Outlined rather than text because once the code is verified
            this is the way forward, and it should still read as a control. */}
        <OutlineButton
          title={t('auth.verify.continueToApp')}
          onPress={() => router.replace('/(tabs)/workout')}
          disabled={!verified}
          height={48}
          testID="verify-continue"
        />
      </View>
    </ScrollView>
  );
}
