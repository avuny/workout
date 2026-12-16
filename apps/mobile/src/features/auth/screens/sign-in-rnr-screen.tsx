import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { Button } from '../../../ui/rnr/button';
import { Input } from '../../../ui/rnr/input';
import { Label } from '../../../ui/rnr/label';
import { Text } from '../../../ui/rnr/text';
import { Checkbox, HeroBand } from '../../../ui/kit';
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

/**
 * Log In, rebuilt on react-native-reusables - a spike, not a replacement.
 * The current screen (`sign-in-screen.tsx`) stays as it is, and Khaled decides
 * between the two from the captures.
 *
 * What this is for: the mockup was translated faithfully and still reads as
 * dated - text colour and size, gaps, borders - because every value on the
 * screen was a measured one-off rather than a token. This screen is the same
 * content composed from a component library whose spacing, type and borders are
 * the library's, to see whether that is the difference he means.
 *
 * Behaviour is deliberately identical to `sign-in-screen.tsx`, and copied
 * rather than imported so that the current screen is not touched by a spike:
 * the same sign-in call, the same session persistence, the same saved-account
 * prefill, the same guest path, the same provider-not-available message, and
 * the same testIDs so the capture harness and the tests read both screens the
 * same way.
 */
export default function SignInRnrScreen() {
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
    <HeroBand
      title="Welcome Back"
      subtitle="Continue your journey. Get stronger every day."
      testID="login-hero">
      <ScrollView
        contentContainerStyle={{ gap: 20, paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
        testID="login-scroll"
      >
          {/* shadow-none on both segments: the button base carries shadow-sm, and a
              drop shadow inside a segmented track is the visual language the
              screen was being rebuilt to get away from. The track and the card
              fill already define the control, so nothing is lost by flattening
              it. The provider pair and the guest action keep theirs for now -
              they carry borders, so their shadow is decoration rather than the
              only thing making them visible. */}
          <View className="bg-muted flex-row rounded-md p-1" testID="login-segments">
            <Button
              variant="secondary"
              className="bg-card h-9 flex-1 shadow-none"
              onPress={() => undefined}
              testID="login-segment-login">
              <Text className="text-foreground text-sm font-semibold">Log In</Text>
            </Button>
            <Button
              variant="ghost"
              className="h-9 flex-1 shadow-none"
              onPress={() => router.push('/sign-up')}
              testID="login-segment-signup">
              <Text className="text-muted-foreground text-sm font-medium">Sign Up</Text>
            </Button>
          </View>

          {saved.length > 0 ? (
            <View className="flex-row flex-wrap gap-2">
              {saved.map((account) => (
                <Button
                  key={account.userId}
                  variant="outline"
                  size="sm"
                  onPress={() => setIdentifier(prefillIdentifier(account))}
                  onLongPress={() => {
                    void removeSaved(account.userId);
                  }}>
                  <Text className="text-sm">{accountLabel(account)}</Text>
                </Button>
              ))}
            </View>
          ) : null}

          <View className="gap-2">
            <Label nativeID="login-identifier-label">Email or Username</Label>
            <Input
              aria-labelledby="login-identifier-label"
              accessibilityLabel="Email or Username"
              value={identifier}
              onChangeText={setIdentifier}
              autoCapitalize="none"
              autoCorrect={false}
              testID="login-identifier"
            />
          </View>

          <View className="gap-2">
            <Label nativeID="login-password-label">Password</Label>
            <Input
              aria-labelledby="login-password-label"
              accessibilityLabel="Password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              testID="login-password"
            />
          </View>

          <View className="flex-row items-center justify-between">
            <Checkbox
              checked={remember}
              onChange={setRemember}
              label="Remember me"
              testID="login-remember"
            />
            <Text
              className="text-primary text-sm font-medium"
              onPress={() => router.push('/forgot-password')}
              accessibilityRole="link">
              Forgot Password?
            </Text>
          </View>

          {error ? (
            <Text className="text-destructive text-sm" accessibilityRole="alert">
              {error}
            </Text>
          ) : null}

          <Button size="lg" onPress={onSubmit} disabled={busy} testID="login-submit">
            <Text>{busy ? 'Signing in…' : 'Sign In'}</Text>
          </Button>

          <View className="flex-row items-center gap-3">
            <View className="bg-border h-px flex-1" />
            <Text className="text-muted-foreground text-xs">Or continue with</Text>
            <View className="bg-border h-px flex-1" />
          </View>

          <View className="flex-row gap-3">
            <Button
              variant="outline"
              className="flex-1"
              onPress={() => onProvider('Google')}
              testID="login-google">
              <Text>Google</Text>
            </Button>
            <Button
              variant="outline"
              className="flex-1"
              onPress={() => onProvider('Apple')}
              testID="login-apple">
              <Text>Apple</Text>
            </Button>
          </View>

          <Button
            variant="ghost"
            onPress={async () => {
              await startGuestSession(await expoGuestStore());
              router.replace('/(tabs)/workout');
            }}
            testID="login-guest">
            <Text>Continue Without an Account</Text>
          </Button>
      </ScrollView>
    </HeroBand>
  );
}
