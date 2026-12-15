import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { authStyles as s } from './auth-styles';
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
    <View style={s.screen}>
      <OnboardingCarousel />
      <Text style={s.heading}>Sign in</Text>
      {saved.length > 0 ? (
        <View style={s.row}>
          <Text style={s.body}>Saved accounts</Text>
          {saved.map((account) => (
            <View key={account.userId}>
              <Pressable accessibilityRole="button" onPress={() => setIdentifier(prefillIdentifier(account))}>
                <Text style={s.buttonLabel}>{accountLabel(account)}</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Remove ${accountLabel(account)}`}
                onPress={() => { void removeSaved(account.userId); }}
              >
                <Text style={s.linkLabel}>Remove</Text>
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}
      <TextInput accessibilityLabel="Email or username" autoCapitalize="none" onChangeText={setIdentifier} placeholder="Email or username" style={s.input} value={identifier} />
      <TextInput accessibilityLabel="Password" onChangeText={setPassword} placeholder="Password" secureTextEntry style={s.input} value={password} />
      {error ? <Text accessibilityRole="alert" style={s.error}>{error}</Text> : null}
      <Pressable accessibilityRole="button" disabled={busy} onPress={onSubmit} style={s.button}>
        <Text style={s.buttonLabel}>{busy ? 'Signing in…' : 'Sign in'}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => router.push('/forgot-password')} style={s.link}>
        <Text style={s.linkLabel}>Forgot password</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => router.push('/sign-up')} style={s.link}>
        <Text style={s.linkLabel}>Create account</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        onPress={async () => {
          await startGuestSession(await expoGuestStore());
          router.replace('/(tabs)/workout');
        }}
        style={s.link}
      >
        <Text style={s.linkLabel}>Use without an account</Text>
      </Pressable>
      <Text style={s.body}>Without an account everything stays on this device, on the free limits. If you sign up later, your work moves into the account.</Text>
    </View>
  );
}
