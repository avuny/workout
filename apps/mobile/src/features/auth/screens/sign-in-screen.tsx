import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { OnboardingCarousel } from '../../onboarding/slide-carousel';
import { expoSecureTokenStore, persistSession } from '../lib/session';
import { expoGuestStore, startGuestSession } from '../lib/guest';
import { signInWithEmail } from '../api/sign-in';

export default function SignInScreen() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit() {
    setBusy(true); setError(null);
    const result = await signInWithEmail(identifier, password);
    if (!result.ok) { setBusy(false); setError(result.message); return; }
    await persistSession(result.data, await expoSecureTokenStore());
    setBusy(false);
    router.replace('/(tabs)/workout');
  }

  return (
    <View>
      <OnboardingCarousel />
      <Text>Sign in</Text>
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
