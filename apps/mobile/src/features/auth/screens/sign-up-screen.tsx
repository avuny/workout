import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { authStyles as s } from './auth-styles';
import { registerWithEmail } from '../api/register';
import { expoSecureTokenStore, persistSession } from '../lib/session';
import { claimPendingGuestData } from '../api/claim';
import { loadGuestOwnedRows, ownClaimedRows } from '../lib/guest-rows';
import { rememberAccount } from '../lib/saved-accounts';

/**
 * Sign-up lands on protected tabs (session issued at registration, unverified
 * local use allowed). Email OTP verification is offered next and never blocks.
 */
export default function SignUpScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit() {
    setBusy(true);
    setError(null);
    const result = await registerWithEmail(email, username, password);
    if (!result.ok) { setBusy(false); setError(result.message); return; }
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
        emailSent: result.data.verificationEmailSent ? '1' : '0',
        resendAvailableAt: result.data.otp.resendAvailableAt,
      },
    });
  }

  return (
    <View style={s.screen}>
      <Text style={s.heading}>Create account</Text>
      <TextInput accessibilityLabel="Email" autoCapitalize="none" keyboardType="email-address"
        onChangeText={setEmail} placeholder="Email" style={s.input} value={email} />
      <TextInput accessibilityLabel="Username" autoCapitalize="none"
        onChangeText={setUsername} placeholder="Username" style={s.input} value={username} />
      <TextInput accessibilityLabel="Password" onChangeText={setPassword}
        placeholder="Password (at least 8 characters)" secureTextEntry style={s.input} value={password} />
      {error ? <Text accessibilityRole="alert" style={s.error}>{error}</Text> : null}
      <Pressable accessibilityRole="button" disabled={busy} onPress={onSubmit} style={s.button}>
        <Text style={s.buttonLabel}>{busy ? 'Creating…' : 'Sign up'}</Text>
      </Pressable>
    </View>
  );
}
