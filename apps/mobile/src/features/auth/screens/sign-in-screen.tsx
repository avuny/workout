import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { OnboardingCarousel } from '../../onboarding/slide-carousel';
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
 * Second screen on the uniwind class layer (#65 screen migration, named by
 * agent-011 on #65): every style below is a class string naming a semantic
 * role (`bg-background`, `text-foreground`, `text-muted-foreground`,
 * `border-muted-foreground`), never a palette class or a raw colour, and
 * the spacing/type values are the exact ones `authStyles` carried
 * (p-6 = spacing.xl, gap-3 = spacing.md, gap-1 = spacing.xs, py-2 =
 * spacing.sm, py-3 = spacing.md, text-2xl = type.heading, text-sm =
 * type.body, text-[17px] = type.title), so this is a layer migration, not
 * a redesign. `auth-styles.ts` stays until forgot-password and
 * verify-email migrate in their own PRs — one screen per PR, never half.
 * Unlike the static light-palette `authStyles`, the class layer follows
 * the resolved light/dark variant, so this screen now paints the
 * background/foreground roles in dark instead of inheriting defaults.
 */
export default function SignInScreen() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<SavedAccount[]>([]);

  useEffect(() => {
    let live = true;
    listSavedAccounts()
      .then((rows) => { if (live) setSaved(rows); })
      .catch(() => undefined);
    return () => { live = false; };
  }, []);

  async function removeSaved(userId: string) {
    await forgetAccount(userId).catch(() => undefined);
    setSaved(await listSavedAccounts().catch(() => []));
  }

  async function onSubmit() {
    setBusy(true); setError(null);
    const result = await signInWithEmail(identifier, password);
    if (!result.ok) { setBusy(false); setError(result.message); return; }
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

  return (
    <View className="flex-1 gap-3 bg-background p-6">
      <OnboardingCarousel />
      <Text className="text-2xl font-bold text-foreground">Sign in</Text>
      {saved.length > 0 ? (
        <View className="gap-1">
          <Text className="text-sm text-muted-foreground">Saved accounts</Text>
          {saved.map((account) => (
            <View key={account.userId}>
              <Pressable accessibilityRole="button" onPress={() => setIdentifier(prefillIdentifier(account))}>
                <Text className="text-[17px] font-semibold text-foreground">{accountLabel(account)}</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Remove ${accountLabel(account)}`}
                onPress={() => { void removeSaved(account.userId); }}
              >
                <Text className="text-sm text-muted-foreground">Remove</Text>
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}
      <TextInput accessibilityLabel="Email or username" autoCapitalize="none" onChangeText={setIdentifier} placeholder="Email or username" className="border-b border-muted-foreground py-2 text-sm text-foreground" value={identifier} />
      <TextInput accessibilityLabel="Password" onChangeText={setPassword} placeholder="Password" secureTextEntry className="border-b border-muted-foreground py-2 text-sm text-foreground" value={password} />
      {error ? <Text accessibilityRole="alert" className="text-sm font-semibold text-foreground">{error}</Text> : null}
      <Pressable accessibilityRole="button" disabled={busy} onPress={onSubmit} className="items-center py-3">
        <Text className="text-[17px] font-semibold text-foreground">{busy ? 'Signing in…' : 'Sign in'}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => router.push('/forgot-password')} className="items-center py-2">
        <Text className="text-sm text-muted-foreground">Forgot password</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => router.push('/sign-up')} className="items-center py-2">
        <Text className="text-sm text-muted-foreground">Create account</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        onPress={async () => {
          await startGuestSession(await expoGuestStore());
          router.replace('/(tabs)/workout');
        }}
        className="items-center py-2"
      >
        <Text className="text-sm text-muted-foreground">Use without an account</Text>
      </Pressable>
      <Text className="text-sm text-muted-foreground">Without an account everything stays on this device, on the free limits. If you sign up later, your work moves into the account.</Text>
    </View>
  );
}
