import { KitIcon } from '../../../../components/ui/kit/icon';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { Text } from '../../../../components/ui/text';
import { useTheme } from '../../../../components/ui/theme';
import { typeStyle } from '../../../../components/ui/type-scale';
import {
  AvatarChip,
  Checkbox,
  GhostButton,
  HeroBand,
  PrimaryButton,
  Segmented,
  TextField,
} from '../../../../components/ui/kit';
import { expoSecureTokenStore, persistSession } from '../lib/session';
import { expoGuestStore, startGuestSession } from '../lib/guest';
import { signInWithEmail } from '../api/sign-in';
import { registerWithEmail } from '../api/register';
import { claimPendingGuestData } from '../api/claim';
import { loadGuestOwnedRows, ownClaimedRows } from '../lib/guest-rows';
import {
  accountLabel,
  forgetAccount,
  listSavedAccounts,
  prefillIdentifier,
  rememberAccount,
  type SavedAccount,
} from '../lib/saved-accounts';
import { authErrorMessage } from '../../../i18n/screen-copy';
import { useTranslation } from '../../../i18n/use-translation';

export type AuthMode = 'login' | 'signup';
type FieldErrors = { email?: string; username?: string };

/**
 * Log In / Sign Up (U2/U3, mockups image-e265246a.jpg and
 * image-5560e262.jpg): one screen with two segment states, the way Workout
 * and History swap inside their tab. The hero band, the sheet and the
 * segmented control stay mounted across a switch; only the form below the
 * control changes, so the chrome does not re-enter and the navigation stack
 * does not grow (#211 - both segments used to `router.push` the other route,
 * so back walked through every toggle).
 *
 * The two routes still exist as entry points: `/sign-in` mounts this screen
 * in the login state and `/sign-up` in the signup state, so deep links and
 * the session guard land where they always did. Switching after that is
 * state, never navigation. Forgot Password and Verify Email carry no
 * segmented control and stay separate routes reached by push/replace; the
 * owner named Log In and Sign Up, so no control is invented for them.
 *
 * Behaviours that are decisions, not design, carried over unchanged:
 * - Switching segments unmounts the form being left, so typed input is
 *   cleared by the switch (the sign-up brief's choice, still tested).
 * - "Remember me" renders unchecked, as the mockup draws it, and the session
 *   persists either way (#104 holds what the box should do).
 * - Google and Apple are drawn and reachable, but no provider flow exists
 *   yet (issues 4 and 5). Pressing one says so on the screen rather than
 *   doing nothing, because a dead button reads as a bug.
 * - A duplicate email or username error lands on the field that owns it;
 *   anything else (network, validation) is a screen-level alert.
 * - Sign-up success is unchanged: session persisted, guest rows claimed,
 *   account remembered, then replace to verify-email.
 */
export default function AuthScreen({ initialMode }: { initialMode: AuthMode }) {
  const theme = useTheme();
  const t = useTranslation();
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const login = mode === 'login';

  return (
    <HeroBand
      title={login ? 'Welcome Back' : t('auth.signUp.title')}
      subtitle={login ? 'Continue your journey. Get stronger every day.' : t('auth.signUp.subtitle')}
      testID={login ? 'login-hero' : 'signup-hero'}
    >
      {/* The sheet scrolls. Without this the content simply overflows on a
          short phone and the last action is unreachable - the small-device
          capture leg found exactly that on Log In. */}
      <ScrollView
        contentContainerStyle={{ gap: theme.spacing.lg, paddingBottom: theme.spacing.xl }}
        showsVerticalScrollIndicator={false}
        testID={login ? 'login-scroll' : 'signup-scroll'}
        // A field is at the top of this form and the submit button is below it:
        // the first tap after typing must land on the button rather than be
        // swallowed by the keyboard dismissing itself (#268).
        keyboardShouldPersistTaps="handled"
      >
        <Segmented<AuthMode>
          options={[
            { value: 'login', label: login ? 'Log In' : t('auth.signUp.logIn') },
            { value: 'signup', label: login ? 'Sign Up' : t('auth.signUp.signUp') },
          ]}
          value={mode}
          onChange={setMode}
          testID={login ? 'login-segments' : 'signup-segments'}
        />

        {login ? <LogInForm /> : <SignUpForm />}
      </ScrollView>
    </HeroBand>
  );
}

function LogInForm() {
  const theme = useTheme();
  const t = useTranslation();
  const router = useRouter();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<SavedAccount[]>([]);

  useEffect(() => {
    let live = true;
    listSavedAccounts()
      .then((rows) => {
        if (live) setSaved(rows);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);

  async function removeSaved(userId: string) {
    await forgetAccount(userId).catch(() => undefined);
    setSaved(await listSavedAccounts().catch(() => []));
  }

  async function onSubmit() {
    setBusy(true);
    setError(null);
    const result = await signInWithEmail(identifier, password);
    if (!result.ok) {
      setBusy(false);
      setError(result.message);
      return;
    }
    await persistSession(result.data, await expoSecureTokenStore());
    // Remember the identity so the next sign-in is one tap; no credential is kept.
    await rememberAccount({
      userId: result.data.user.id,
      email: result.data.user.email,
      username: result.data.user.username ?? null,
      lastUsedAt: new Date().toISOString(),
    }).catch(() => undefined);
    setBusy(false);
    router.replace('/(tabs)/workout');
  }

  function onProvider(name: string) {
    setError(`${name} sign-in is not available yet. Use your email and password for now.`);
  }

  return (
    <>
      {saved.length > 0 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
          {saved.map((account) => (
            <AvatarChip
              key={account.userId}
              label={accountLabel(account)}
              selectLabel={t('common.useSavedAccount', { label: accountLabel(account) })}
              removeLabel={t('common.removeSavedAccount', { label: accountLabel(account) })}
              onSelect={() => setIdentifier(prefillIdentifier(account))}
              onRemove={() => {
                void removeSaved(account.userId);
              }}
            />
          ))}
        </View>
      ) : null}

      <TextField
        label="Email or Username"
        value={identifier}
        onChangeText={setIdentifier}
        autoCapitalize="none"
        autoCorrect={false}
        testID="login-identifier"
      />
      <TextField
        label="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        testID="login-password"
      />

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Checkbox checked={remember} onChange={setRemember} label="Remember me" testID="login-remember" />
        <Pressable accessibilityRole="link" onPress={() => router.push('/forgot-password')}>
          {/* Brand green, not foreground: the mockup draws this as a link and a
              bold black label reads as a third field label. --primary-text is
              the role with the contrast for text on the background (4.50). */}
          <Text style={{ ...typeStyle('link'), color: theme.color.primaryText }}>Forgot Password?</Text>
        </Pressable>
      </View>

      {error ? (
        <Text accessibilityRole="alert" style={{ ...typeStyle('meta'), color: theme.color.destructive }}>
          {error}
        </Text>
      ) : null}

      <PrimaryButton
        title={busy ? 'Signing in…' : 'Sign In'}
        onPress={onSubmit}
        loading={busy}
        testID="login-submit"
      />

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm }}>
        <View style={{ flex: 1, height: theme.border.hairline, backgroundColor: theme.color.border }} />
        <Text style={{ ...typeStyle('meta'), color: theme.color.mutedForeground }}>Or continue with</Text>
        <View style={{ flex: 1, height: theme.border.hairline, backgroundColor: theme.color.border }} />
      </View>

      <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
        <View style={{ flex: 1 }}>
          <GhostButton title="Google" onPress={() => onProvider('Google')} testID="login-google" />
        </View>
        <View style={{ flex: 1 }}>
          <GhostButton title="Apple" onPress={() => onProvider('Apple')} testID="login-apple" />
        </View>
      </View>

      <GhostButton
        title="Continue Without an Account"
        onPress={async () => {
          await startGuestSession(await expoGuestStore());
          router.replace('/(tabs)/workout');
        }}
        testID="login-guest"
      />
    </>
  );
}

function SignUpForm() {
  const router = useRouter();
  const theme = useTheme();
  const t = useTranslation();
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // The rule line is validation state, not a caption: idle before anything
  // is typed, passed (green tick) once met, failed the moment it drops back
  // under eight.
  const ruleState = password.length === 0 ? 'idle' : password.length >= 8 ? 'passed' : 'failed';
  const iconColour = theme.color.mutedForeground;

  async function onSubmit() {
    setBusy(true);
    setError(null);
    setFieldErrors({});
    const result = await registerWithEmail(email, username, password);
    if (!result.ok) {
      setBusy(false);
      if (result.code === 'EMAIL_ALREADY_REGISTERED') {
        setFieldErrors({ email: authErrorMessage(t, result) });
      } else if (result.code === 'USERNAME_ALREADY_TAKEN') {
        setFieldErrors({ username: authErrorMessage(t, result) });
      } else {
        setError(authErrorMessage(t, result));
      }
      return;
    }
    await persistSession(result.data, await expoSecureTokenStore());
    // A guest's rows move into the new account here. A failure leaves the guest
    // marker in place, so the next foreground retries instead of losing them.
    await claimPendingGuestData({
      token: result.data.session.token,
      userId: result.data.user.id,
      loadRows: loadGuestOwnedRows,
      ownRows: ownClaimedRows,
    }).catch(() => undefined);
    await rememberAccount({
      userId: result.data.user.id,
      email: result.data.user.email,
      username: result.data.user.username ?? null,
      lastUsedAt: new Date().toISOString(),
    }).catch(() => undefined);
    setBusy(false);
    router.replace({
      pathname: '/verify-email',
      params: {
        challengeId: result.data.otp.challengeId,
        email: result.data.user.email,
        emailSent: result.data.verificationEmailSent ? '1' : '0',
        resendAvailableAt: result.data.otp.resendAvailableAt,
      },
    });
  }

  function onProvider(name: string) {
    setError(t('auth.signUp.providerUnavailable', { provider: name }));
  }

  return (
    <>
      <TextField
        label={t('auth.signUp.email')}
        value={email}
        onChangeText={(next) => {
          setEmail(next);
          setFieldErrors((current) => ({ ...current, email: undefined }));
        }}
        placeholder={t('auth.signUp.emailPlaceholder')}
        leadingIcon={<KitIcon name="mail-outline" size={20} color={iconColour} />}
        error={fieldErrors.email ?? null}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
        testID="signup-email"
      />
      <TextField
        label={t('auth.signUp.username')}
        value={username}
        onChangeText={(next) => {
          setUsername(next);
          setFieldErrors((current) => ({ ...current, username: undefined }));
        }}
        placeholder={t('auth.signUp.usernamePlaceholder')}
        leadingIcon={<KitIcon name="person-outline" size={20} color={iconColour} />}
        error={fieldErrors.username ?? null}
        autoCapitalize="none"
        autoCorrect={false}
        testID="signup-username"
      />
      <TextField
        label={t('auth.signUp.password')}
        value={password}
        onChangeText={setPassword}
        placeholder={t('auth.signUp.passwordPlaceholder')}
        leadingIcon={<KitIcon name="lock-closed-outline" size={20} color={iconColour} />}
        passwordToggle={{
          showIcon: <KitIcon name="eye-outline" size={20} color={iconColour} />,
          hideIcon: <KitIcon name="eye-off-outline" size={20} color={iconColour} />,
          showLabel: t('common.showPassword'),
          hideLabel: t('common.hidePassword'),
        }}
        helper={t('auth.signUp.passwordHelper')}
        helperState={ruleState}
        secureTextEntry
        testID="signup-password"
      />

      {error ? (
        <Text accessibilityRole="alert" style={{ ...typeStyle('meta'), color: theme.color.destructive }}>
          {error}
        </Text>
      ) : null}

      <PrimaryButton
        title={busy ? t('auth.signUp.creating') : t('auth.signUp.createAccount')}
        onPress={onSubmit}
        loading={busy}
        testID="signup-submit"
      />

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm }}>
        <View style={{ flex: 1, height: theme.border.hairline, backgroundColor: theme.color.border }} />
        <Text style={{ ...typeStyle('meta'), color: theme.color.mutedForeground }}>{t('auth.signUp.orContinueWith')}</Text>
        <View style={{ flex: 1, height: theme.border.hairline, backgroundColor: theme.color.border }} />
      </View>

      <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
        <View style={{ flex: 1 }}>
          <GhostButton
            title={t('auth.signUp.google')}
            leadingIcon={<KitIcon name="logo-google" size={18} color={theme.color.foreground} />}
            onPress={() => onProvider('Google')}
            testID="signup-google"
          />
        </View>
        <View style={{ flex: 1 }}>
          <GhostButton
            title={t('auth.signUp.apple')}
            leadingIcon={<KitIcon name="logo-apple" size={18} color={theme.color.foreground} />}
            onPress={() => onProvider('Apple')}
            testID="signup-apple"
          />
        </View>
      </View>
    </>
  );
}
