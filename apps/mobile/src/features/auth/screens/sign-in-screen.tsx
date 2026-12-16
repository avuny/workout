import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { Text } from '../../../ui/text';
import { useTheme } from '../../../ui/theme';
import { typeStyle } from '../../../ui/type-scale';
import {
  AvatarChip,
  Checkbox,
  GhostButton,
  HeroBand,
  PrimaryButton,
  Segmented,
  TextField,
} from '../../../ui/kit';
import { expoSecureTokenStore, persistSession } from '../lib/session';
import { expoGuestStore, startGuestSession } from '../lib/guest';
import { signInWithEmail } from '../api/sign-in';
import {
  accountLabel,
  forgetAccount,
  listSavedAccounts,
  prefillIdentifier,
  rememberAccount,
  type SavedAccount,
} from '../lib/saved-accounts';

type Mode = 'login' | 'signup';

/**
 * Log In (U2, mockup image-e265246a.jpg): the dark hero band carrying the
 * lockup, "Welcome Back" and its subtitle, then a sheet with the Log In / Sign
 * Up segments, the saved-account chips, the two labelled fields, the remember
 * row with its Forgot Password link, the primary action, the provider pair and
 * the guest action.
 *
 * Two behaviours worth knowing when reading this:
 * - "Remember me" renders unchecked, as the mockup draws it, and the session
 *   persists either way. That is today's behaviour held in place; issue 104
 *   holds the question of what the box should do.
 * - Google and Apple are drawn and reachable, but no provider flow exists yet
 *   (issues 4 and 5). Pressing one says so on the screen rather than doing
 *   nothing,
 *   because a dead button reads as a bug and a hidden one contradicts the
 *   mockup.
 */
export default function SignInScreen() {
  const router = useRouter();
  const theme = useTheme();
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
    <HeroBand title="Welcome Back" subtitle="Continue your journey. Get stronger every day." testID="login-hero">
      {/* The sheet scrolls. Without this the content simply overflows on a short
          phone and the last action is unreachable - the small-device capture leg
          found exactly that: on a 320x533 device "Continue Without an Account"
          could not be scrolled to at all. */}
      <ScrollView
        contentContainerStyle={{ gap: theme.spacing.lg, paddingBottom: theme.spacing.xl }}
        showsVerticalScrollIndicator={false}
        testID="login-scroll"
      >
      <Segmented<Mode>
        options={[
          { value: 'login', label: 'Log In' },
          { value: 'signup', label: 'Sign Up' },
        ]}
        value="login"
        onChange={(next) => {
          if (next === 'signup') router.push('/sign-up');
        }}
        testID="login-segments"
      />

      {saved.length > 0 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
          {saved.map((account) => (
            <AvatarChip
              key={account.userId}
              label={accountLabel(account)}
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
      </ScrollView>
    </HeroBand>
  );
}
