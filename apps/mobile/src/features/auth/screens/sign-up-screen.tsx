import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { registerWithEmail } from '../api/register';
import { expoSecureTokenStore, persistSession } from '../lib/session';
import { claimPendingGuestData } from '../api/claim';
import { loadGuestOwnedRows, ownClaimedRows } from '../lib/guest-rows';
import { rememberAccount } from '../lib/saved-accounts';
import { useTopInsetPadding } from '../../../ui/screen-inset';

/**
 * Sign-up lands on protected tabs (session issued at registration, unverified
 * local use allowed). Email OTP verification is offered next and never blocks.
 *
 * First screen on the uniwind class layer (#65 screen migration, adoption
 * shape on #65): every style below is a class string naming a semantic role
 * (`bg-background`, `text-foreground`, `border-muted-foreground`), never a
 * palette class or a raw colour, and the spacing/type values are the exact
 * ones `authStyles` carried (p-6 = spacing.xl, gap-3 = spacing.md,
 * text-2xl = type.heading, text-sm = type.body, text-[17px] = type.title),
 * so this is a layer migration, not a redesign. The other auth screens stay
 * on `authStyles` until their own migration PR — one screen per PR, never
 * half. Unlike the static light-palette `authStyles`, the class layer
 * follows the resolved light/dark variant, so this screen now paints the
 * background/foreground roles in dark instead of inheriting defaults.
 */
export default function SignUpScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const topPadding = useTopInsetPadding();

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
    <View className="flex-1 gap-3 bg-background p-6" style={topPadding}>
      <Text className="text-2xl font-bold text-foreground">Create account</Text>
      <TextInput accessibilityLabel="Email" autoCapitalize="none" keyboardType="email-address"
        className="border-b border-muted-foreground py-2 text-sm text-foreground"
        onChangeText={setEmail} placeholder="Email" value={email} />
      <TextInput accessibilityLabel="Username" autoCapitalize="none"
        className="border-b border-muted-foreground py-2 text-sm text-foreground"
        onChangeText={setUsername} placeholder="Username" value={username} />
      <TextInput accessibilityLabel="Password" onChangeText={setPassword}
        className="border-b border-muted-foreground py-2 text-sm text-foreground"
        placeholder="Password (at least 8 characters)" secureTextEntry value={password} />
      {error ? <Text accessibilityRole="alert" className="text-sm font-semibold text-foreground">{error}</Text> : null}
      <Pressable accessibilityRole="button" className="items-center py-3" disabled={busy} onPress={onSubmit}>
        <Text className="text-[17px] font-semibold text-foreground">{busy ? 'Creating…' : 'Sign up'}</Text>
      </Pressable>
    </View>
  );
}
