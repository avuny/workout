import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { useLocale } from '../../../i18n/locale-context';
import { authErrorMessage } from '../../../i18n/screen-copy';
import { useTranslation } from '../../../i18n/use-translation';
import { Feather } from '@expo/vector-icons';

import { OtpField, PrimaryButton, TextField } from '../../../../components/ui/kit';
import { useTopInsetPadding } from '../../../../components/ui/screen-inset';
import { Text } from '../../../../components/ui/text';
import { useTheme } from '../../../../components/ui/theme';
import { typeStyle } from '../../../../components/ui/type-scale';
import { requestPasswordReset, resetPasswordWithCode } from '../api/forgot-password';

/**
 * Forgot Password (U4, mockup image-57abc74b.jpg): no hero band, no segmented
 * control, no social buttons — a back arrow, the left-aligned title, the
 * subtitle promising a 6-digit reset code, one labelled field, the filled
 * primary action and a centred "Back to Sign In" link. Submitting shows the
 * second state on this same route (six OTP boxes, new + confirm password,
 * "Reset Password", "Request Another Code"); splitting it into two routes is
 * issue 103, parked, and is not pre-built here.
 *
 * The server answers the first step generically, so this screen always
 * advances to the code state and never says whether the account exists: an
 * unknown identifier and a refused resend both come back with no challenge,
 * and the notice stays generic. What the error copy does distinguish is a
 * request that failed (network, rate limit) from that generic answer, so a
 * connection problem is never shown as a bad address.
 */
export default function ForgotPasswordScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { locale } = useLocale();
  const t = useTranslation();
  const [identifier, setIdentifier] = useState('');
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [requested, setRequested] = useState(false);
  const topPadding = useTopInsetPadding();

  function backToSignIn() {
    router.replace('/sign-in');
  }

  async function requestCode(): Promise<boolean> {
    if (identifier.trim().length === 0) {
      setError(t('auth.forgot.enterEmailOrUsername'));
      return false;
    }
    setBusy(true);
    setError(null);
    const result = await requestPasswordReset(identifier.trim());
    setBusy(false);
    if (!result.ok) {
      setError(authErrorMessage(t, result));
      return false;
    }
    setChallengeId(result.data.otp?.challengeId ?? null);
    setNotice(
      result.data.verificationEmailSent
        ? t('auth.forgot.codeSent')
        : result.data.otp
          ? t('auth.forgot.deliveryNotConfigured')
          : t('auth.forgot.codeOnItsWay'),
    );
    return true;
  }

  async function onRequest() {
    if (await requestCode()) setRequested(true);
  }

  async function onRequestAnother() {
    if (await requestCode()) setCode('');
  }

  async function onReset() {
    if (password !== confirmPassword) {
      setError(t('auth.forgot.passwordsDoNotMatch'));
      return;
    }
    if (!challengeId) {
      setError(t('auth.forgot.codeDidNotWork'));
      return;
    }
    setBusy(true);
    setError(null);
    const result = await resetPasswordWithCode(challengeId, code, password);
    setBusy(false);
    if (!result.ok) {
      setError(authErrorMessage(t, result));
      return;
    }
    router.replace('/sign-in');
  }

  return (
    <View
      testID="forgot-screen"
      style={{
        flex: 1,
        backgroundColor: theme.color.background,
        paddingHorizontal: theme.spacing.xl,
        // Design spacing (xxl) below the device inset, so the back arrow
        // clears the status bar (issue 117) without losing the mockup's top gap.
        paddingTop: topPadding.paddingTop + theme.spacing.sm,
        paddingBottom: theme.spacing.xl,
        gap: theme.spacing.lg,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('auth.forgot.backToSignIn')}
        testID="forgot-back"
        onPress={backToSignIn}
        style={{
          alignSelf: 'flex-start',
          width: 44,
          height: 44,
          justifyContent: 'center',
        }}
      >
        {/* A glyph, as the kit's AvatarChip draws its dismiss cross: importing
            the icon font here would pull it into every suite that imports the
            auth index. The arrow flips with direction (spec section 9). */}
        <Text
          testID="forgot-back-glyph"
          style={{ fontSize: 24, lineHeight: 28, color: theme.color.foreground }}
        >
          {locale === 'ar' ? '→' : '←'}
        </Text>
      </Pressable>

      {!requested ? (
        <>
          <View style={{ gap: theme.spacing.sm }}>
            <Text style={{ ...typeStyle('title'), color: theme.color.foreground }}>
              {t('auth.forgot.title')}
            </Text>
            <Text style={{ ...typeStyle('body'), color: theme.color.mutedForeground }}>
              {t('auth.forgot.subtitle')}
            </Text>
          </View>

          <TextField
            label={t('auth.forgot.emailOrUsername')}
            value={identifier}
            onChangeText={setIdentifier}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder={t('auth.forgot.emailOrUsernamePlaceholder')}
            leadingIcon={<Feather name="mail" size={18} color={theme.color.mutedForeground} />}
            testID="forgot-identifier"
          />

          {error ? (
            <Text
              accessibilityRole="alert"
              style={{ ...typeStyle('meta'), color: theme.color.destructive }}
            >
              {error}
            </Text>
          ) : null}

          <PrimaryButton
            title={t('auth.forgot.sendResetCode')}
            onPress={onRequest}
            disabled={identifier.trim().length === 0}
            loading={busy}
            testID="forgot-submit"
          />

          <Pressable
            accessibilityRole="link"
            onPress={backToSignIn}
            style={{ alignSelf: 'center', paddingVertical: theme.spacing.sm }}
          >
            <Text style={{ ...typeStyle('link'), color: theme.color.mutedForeground }}>
              {t('auth.forgot.backToSignIn')}
            </Text>
          </Pressable>
        </>
      ) : (
        <>
          <View style={{ gap: theme.spacing.sm }}>
            <Text style={{ ...typeStyle('title'), color: theme.color.foreground }}>
              {t('auth.forgot.resetTitle')}
            </Text>
            <Text style={{ ...typeStyle('body'), color: theme.color.mutedForeground }}>
              {t('auth.forgot.resetSubtitle')}
            </Text>
            {notice ? (
              <Text style={{ ...typeStyle('body'), color: theme.color.mutedForeground }}>
                {notice}
              </Text>
            ) : null}
          </View>

          <OtpField
          value={code}
          digitLabel={(digit, total) => t('common.otpDigit', { digit, total })}
          onChange={setCode}
          testID="forgot-code"
        />

          <TextField
            label={t('auth.forgot.newPassword')}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            passwordToggle={{
              showIcon: <Feather name="eye" size={18} color={theme.color.mutedForeground} />,
              hideIcon: <Feather name="eye-off" size={18} color={theme.color.mutedForeground} />,
              showLabel: t('common.showPassword'),
              hideLabel: t('common.hidePassword'),
            }}
            placeholder={t('auth.forgot.newPasswordPlaceholder')}
            leadingIcon={<Feather name="lock" size={18} color={theme.color.mutedForeground} />}
            helper={t('auth.forgot.passwordHelper')}
            helperState={password.length >= 8 ? 'passed' : 'idle'}
            testID="forgot-password"
          />
          <TextField
            label={t('auth.forgot.confirmNewPassword')}
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            secureTextEntry
            passwordToggle={{
              showIcon: <Feather name="eye" size={18} color={theme.color.mutedForeground} />,
              hideIcon: <Feather name="eye-off" size={18} color={theme.color.mutedForeground} />,
              showLabel: t('common.showPassword'),
              hideLabel: t('common.hidePassword'),
            }}
            placeholder={t('auth.forgot.confirmPlaceholder')}
            leadingIcon={<Feather name="lock" size={18} color={theme.color.mutedForeground} />}
            testID="forgot-confirm-password"
          />

          {error ? (
            <Text
              accessibilityRole="alert"
              style={{ ...typeStyle('meta'), color: theme.color.destructive }}
            >
              {error}
            </Text>
          ) : null}

          <PrimaryButton
            title={t('auth.forgot.resetPassword')}
            onPress={onReset}
            disabled={code.length !== 6 || password.length < 8 || confirmPassword.length === 0}
            loading={busy}
            testID="forgot-reset"
          />

          <Pressable
            accessibilityRole="link"
            accessibilityState={{ disabled: busy }}
            disabled={busy}
            onPress={onRequestAnother}
            style={{ alignSelf: 'center', paddingVertical: theme.spacing.sm }}
          >
            <Text style={{ ...typeStyle('link'), color: theme.color.mutedForeground }}>
              {t('auth.forgot.requestAnotherCode')}
            </Text>
          </Pressable>
        </>
      )}
    </View>
  );
}
