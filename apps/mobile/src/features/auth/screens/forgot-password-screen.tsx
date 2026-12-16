import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { requestPasswordReset, resetPasswordWithCode } from '../api/forgot-password';
import { useTopInsetPadding } from '../../../ui/screen-inset';

/**
 * Forgot password (#45): identifier -> OTP code + new password, wired to the
 * existing server reset (which signs out other sessions). The server answers
 * the first step generically, so this screen always advances to the code
 * step and never says whether the account exists; when no challenge was
 * issued the code step simply cannot succeed and says so generically.
 *
 * Third screen on the uniwind class layer (#65 screen migration, named by
 * agent-011 on #65): every style below is a class string naming a semantic
 * role (`bg-background`, `text-foreground`, `text-muted-foreground`,
 * `border-muted-foreground`), never a palette class or a raw colour, and
 * the spacing/type values are the exact ones `authStyles` carried
 * (p-6 = spacing.xl, gap-3 = spacing.md, py-2 = spacing.sm, py-3 =
 * spacing.md, text-2xl = type.heading, text-sm = type.body,
 * text-[17px] = type.title), so this is a layer migration, not a
 * redesign. `auth-styles.ts` stays until verify-email migrates in its
 * own PR — one screen per PR, never half. Unlike the static
 * light-palette `authStyles`, the class layer follows the resolved
 * light/dark variant, so this screen now paints the
 * background/foreground roles in dark instead of inheriting defaults.
 */
export default function ForgotPasswordScreen() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState('');
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [requested, setRequested] = useState(false);
  const topPadding = useTopInsetPadding();

  async function onRequest() {
    setBusy(true); setError(null);
    const result = await requestPasswordReset(identifier);
    setBusy(false);
    if (!result.ok) { setError(result.message); return; }
    setChallengeId(result.data.otp?.challengeId ?? null);
    setNotice(
      result.data.verificationEmailSent
        ? 'We sent a 6-digit code to your email.'
        : result.data.otp
          ? 'Email delivery is not configured yet, so no code was sent. If you have a code, enter it below.'
          : 'If an account matches that email or username, a code is on its way.',
    );
    setRequested(true);
  }

  async function onReset() {
    if (!challengeId) {
      setError('That code did not work. Request a new code and try again.');
      return;
    }
    setBusy(true); setError(null);
    const result = await resetPasswordWithCode(challengeId, code, password);
    setBusy(false);
    if (!result.ok) { setError(result.message); return; }
    router.replace('/sign-in');
  }

  return (
    <View className="flex-1 gap-3 bg-background p-6" style={topPadding}>
      <Text className="text-2xl font-bold text-foreground">Forgot password</Text>
      {!requested ? (
        <>
          <Text className="text-sm text-muted-foreground">Enter your email or username and we will send a 6-digit code to reset your password.</Text>
          <TextInput accessibilityLabel="Email or username" autoCapitalize="none" onChangeText={setIdentifier} placeholder="Email or username" className="border-b border-muted-foreground py-2 text-sm text-foreground" value={identifier} />
          {error ? <Text accessibilityRole="alert" className="text-sm font-semibold text-foreground">{error}</Text> : null}
          <Pressable accessibilityRole="button" disabled={busy || identifier.trim().length === 0} onPress={onRequest} className="items-center py-3">
            <Text className="text-[17px] font-semibold text-foreground">{busy ? 'Sending…' : 'Send reset code'}</Text>
          </Pressable>
        </>
      ) : (
        <>
          {notice ? <Text className="text-sm text-muted-foreground">{notice}</Text> : null}
          <TextInput accessibilityLabel="Reset code" keyboardType="number-pad" maxLength={6} onChangeText={setCode} placeholder="6-digit code" className="border-b border-muted-foreground py-2 text-sm text-foreground" value={code} />
          <TextInput accessibilityLabel="New password" onChangeText={setPassword} placeholder="New password" secureTextEntry className="border-b border-muted-foreground py-2 text-sm text-foreground" value={password} />
          {error ? <Text accessibilityRole="alert" className="text-sm font-semibold text-foreground">{error}</Text> : null}
          <Pressable accessibilityRole="button" disabled={busy || code.trim().length !== 6 || password.length < 8} onPress={onReset} className="items-center py-3">
            <Text className="text-[17px] font-semibold text-foreground">{busy ? 'Resetting…' : 'Reset password'}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" disabled={busy} onPress={() => { setRequested(false); setError(null); }} className="items-center py-2">
            <Text className="text-sm text-muted-foreground">Request a new code</Text>
          </Pressable>
        </>
      )}
      <Pressable accessibilityRole="button" onPress={() => router.replace('/sign-in')} className="items-center py-2">
        <Text className="text-sm text-muted-foreground">Back to sign in</Text>
      </Pressable>
    </View>
  );
}
