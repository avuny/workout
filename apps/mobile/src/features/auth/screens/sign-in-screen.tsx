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
    <View>
      <OnboardingCarousel />
      <Text>Sign in</Text>
      {saved.length > 0 ? (
        <View>
          <Text>Saved accounts</Text>
          {saved.map((account) => (
            <View key={account.userId}>
              <Pressable accessibilityRole="button" onPress={() => setIdentifier(prefillIdentifier(account))}>
                <Text>{accountLabel(account)}</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Remove ${accountLabel(account)}`}
                onPress={() => { void removeSaved(account.userId); }}
              >
                <Text>Remove</Text>
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}
      <TextInput accessibilityLabel="Email or username" autoCapitalize="none" onChangeText={setIdentifier} placeholder="Email or username" value={identifier} />
      <TextInput accessibilityLabel="Password" onChangeText={setPassword} placeholder="Password" secureTextEntry value={password} />
      {error ? <Text accessibilityRole="alert">{error}</Text> : null}
      <Pressable accessibilityRole="button" disabled={busy} onPress={onSubmit}>
        <Text>{busy ? 'Signing in…' : 'Sign in'}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => router.push('/sign-up')}>
        <Text>Create account</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        onPress={async () => {
          await startGuestSession(await expoGuestStore());
          router.replace('/(tabs)/workout');
        }}
      >
        <Text>Use without an account</Text>
      </Pressable>
      <Text>Without an account everything stays on this device, on the free limits. If you sign up later, your work moves into the account.</Text>
    </View>
  );
}
