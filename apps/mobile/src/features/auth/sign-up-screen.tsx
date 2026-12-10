import * as SecureStore from 'expo-secure-store';
import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { registerWithEmail } from './register';

/**
 * P1-S1-T1 sign-up screen. On success the (unverified) account is stored
 * locally and the user can keep using the app offline; verification happens
 * via the emailed link and never blocks local use.
 */
export default function SignUpScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onSubmit() {
    setBusy(true);
    setError(null);
    const result = await registerWithEmail(email, password);
    setBusy(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    await SecureStore.setItemAsync(
      'auth.localUser',
      JSON.stringify({ id: result.data.user.id, email: result.data.user.email, emailVerified: false }),
    );
    setDone(true);
  }

  if (done) {
    return (
      <View>
        <Text>Account created. We sent a verification email.</Text>
        <Text>You can use the app now — verification does not block local use.</Text>
      </View>
    );
  }

  return (
    <View>
      <Text>Create account</Text>
      <TextInput
        accessibilityLabel="Email"
        autoCapitalize="none"
        keyboardType="email-address"
        onChangeText={setEmail}
        placeholder="Email"
        value={email}
      />
      <TextInput
        accessibilityLabel="Password"
        onChangeText={setPassword}
        placeholder="Password (at least 8 characters)"
        secureTextEntry
        value={password}
      />
      {error ? <Text accessibilityRole="alert">{error}</Text> : null}
      <Pressable accessibilityRole="button" disabled={busy} onPress={onSubmit}>
        <Text>{busy ? 'Creating…' : 'Sign up'}</Text>
      </Pressable>
    </View>
  );
}
