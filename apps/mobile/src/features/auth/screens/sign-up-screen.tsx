import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { Text } from '../../../ui/text';
import { useTheme } from '../../../ui/theme';
import { typeStyle } from '../../../ui/type-scale';
import { GhostButton, HeroBand, PrimaryButton, Segmented, TextField } from '../../../ui/kit';
import { registerWithEmail } from '../api/register';
import { expoSecureTokenStore, persistSession } from '../lib/session';
import { claimPendingGuestData } from '../api/claim';
import { loadGuestOwnedRows, ownClaimedRows } from '../lib/guest-rows';
import { rememberAccount } from '../lib/saved-accounts';

type Mode = 'login' | 'signup';
type FieldErrors = { email?: string; username?: string };

/**
 * Sign Up (U3, mockup image-5560e262.jpg, spec §7 item 5): the same dark
 * hero band as Log In carrying the lockup, "Create Your Account" and its
 * subcopy, then a sheet overlapping the band by 32pt with the Log In / Sign
 * Up segments (Sign Up active), the three labelled fields, the live
 * password rule, the one filled primary, and the provider pair demoted to
 * ghost. Nothing else is drawn — no confirm-password field, no terms line,
 * no guest action — so none is added.
 *
 * Held to spec §11: fields carry real leading icons, placeholders that say
 * what goes in them, and a password reveal; "Create Account" is the only
 * filled action; depth is the kit's (muted track, card active segment);
 * Google and Apple draw their brand glyphs rather than coloured text;
 * hierarchy is the kit type roles.
 *
 * Behaviours that are decisions, not design:
 * - The Log In segment routes to /sign-in and typed input here is
 *   deliberately cleared by that navigation (the brief allows either;
 *   clearing is the choice, and it is tested).
 * - Google and Apple are drawn and reachable, but no provider flow exists
 *   yet (issues 4 and 5). Pressing one says so on the screen rather than
 *   doing nothing, the same honesty as Log In.
 * - A duplicate email or username error lands on the field that owns it;
 *   anything else (network, validation) is a screen-level alert.
 * - Success is unchanged: session persisted, guest rows claimed, account
 *   remembered, then replace to verify-email. Verification is offered,
 *   never blocking.
 */
export default function SignUpScreen() {
  const router = useRouter();
  const theme = useTheme();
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
        setFieldErrors({ email: result.message });
      } else if (result.code === 'USERNAME_ALREADY_TAKEN') {
        setFieldErrors({ username: result.message });
      } else {
        setError(result.message);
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
    setError(`${name} sign-up is not available yet. Use your email and password for now.`);
  }

  return (
    <HeroBand
      title="Create Your Account"
      subtitle="Start building your stronger self."
      testID="signup-hero"
    >
      {/* The sheet scrolls, as on Log In: on a short phone the provider pair
          must stay reachable rather than overflowing off the bottom. */}
      <ScrollView
        contentContainerStyle={{ gap: theme.spacing.lg, paddingBottom: theme.spacing.xl }}
        showsVerticalScrollIndicator={false}
        testID="signup-scroll"
      >
        <Segmented<Mode>
          options={[
            { value: 'login', label: 'Log In' },
            { value: 'signup', label: 'Sign Up' },
          ]}
          value="signup"
          onChange={(next) => {
            if (next === 'login') router.push('/sign-in');
          }}
          testID="signup-segments"
        />

        <TextField
          label="Email address"
          value={email}
          onChangeText={(next) => {
            setEmail(next);
            setFieldErrors((current) => ({ ...current, email: undefined }));
          }}
          placeholder="you@example.com"
          leadingIcon={<Ionicons name="mail-outline" size={20} color={iconColour} />}
          error={fieldErrors.email ?? null}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          testID="signup-email"
        />
        <TextField
          label="Username"
          value={username}
          onChangeText={(next) => {
            setUsername(next);
            setFieldErrors((current) => ({ ...current, username: undefined }));
          }}
          placeholder="Choose a username"
          leadingIcon={<Ionicons name="person-outline" size={20} color={iconColour} />}
          error={fieldErrors.username ?? null}
          autoCapitalize="none"
          autoCorrect={false}
          testID="signup-username"
        />
        <TextField
          label="Password"
          value={password}
          onChangeText={setPassword}
          placeholder="Create a password"
          leadingIcon={<Ionicons name="lock-closed-outline" size={20} color={iconColour} />}
          passwordToggle={{
            showIcon: <Ionicons name="eye-outline" size={20} color={iconColour} />,
            hideIcon: <Ionicons name="eye-off-outline" size={20} color={iconColour} />,
          }}
          helper="Minimum 8 characters"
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
          title={busy ? 'Creating…' : 'Create Account'}
          onPress={onSubmit}
          loading={busy}
          testID="signup-submit"
        />

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm }}>
          <View style={{ flex: 1, height: theme.border.hairline, backgroundColor: theme.color.border }} />
          <Text style={{ ...typeStyle('meta'), color: theme.color.mutedForeground }}>Or continue with</Text>
          <View style={{ flex: 1, height: theme.border.hairline, backgroundColor: theme.color.border }} />
        </View>

        <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
          <View style={{ flex: 1 }}>
            <GhostButton
              title="Google"
              leadingIcon={<Ionicons name="logo-google" size={18} color={theme.color.foreground} />}
              onPress={() => onProvider('Google')}
              testID="signup-google"
            />
          </View>
          <View style={{ flex: 1 }}>
            <GhostButton
              title="Apple"
              leadingIcon={<Ionicons name="logo-apple" size={18} color={theme.color.foreground} />}
              onPress={() => onProvider('Apple')}
              testID="signup-apple"
            />
          </View>
        </View>
      </ScrollView>
    </HeroBand>
  );
}
