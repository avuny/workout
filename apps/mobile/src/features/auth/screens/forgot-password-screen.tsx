import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { authStyles as s } from './auth-styles';
import { requestPasswordReset, resetPasswordWithCode } from '../api/forgot-password';

/**
 * Forgot password (#45): identifier -> OTP code + new password, wired to the
 * existing server reset (which signs out other sessions). The server answers
 * the first step generically, so this screen always advances to the code
 * step and never says whether the account exists; when no challenge was
 * issued the code step simply cannot succeed and says so generically.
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
    <View style={s.screen}>
      <Text style={s.heading}>Forgot password</Text>
      {!requested ? (
        <>
          <Text style={s.body}>Enter your email or username and we will send a 6-digit code to reset your password.</Text>
          <TextInput accessibilityLabel="Email or username" autoCapitalize="none" onChangeText={setIdentifier} placeholder="Email or username" style={s.input} value={identifier} />
          {error ? <Text accessibilityRole="alert" style={s.error}>{error}</Text> : null}
          <Pressable accessibilityRole="button" disabled={busy || identifier.trim().length === 0} onPress={onRequest} style={s.button}>
            <Text style={s.buttonLabel}>{busy ? 'Sending…' : 'Send reset code'}</Text>
          </Pressable>
        </>
      ) : (
        <>
          {notice ? <Text style={s.body}>{notice}</Text> : null}
          <TextInput accessibilityLabel="Reset code" keyboardType="number-pad" maxLength={6} onChangeText={setCode} placeholder="6-digit code" style={s.input} value={code} />
          <TextInput accessibilityLabel="New password" onChangeText={setPassword} placeholder="New password" secureTextEntry style={s.input} value={password} />
          {error ? <Text accessibilityRole="alert" style={s.error}>{error}</Text> : null}
          <Pressable accessibilityRole="button" disabled={busy || code.trim().length !== 6 || password.length < 8} onPress={onReset} style={s.button}>
            <Text style={s.buttonLabel}>{busy ? 'Resetting…' : 'Reset password'}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" disabled={busy} onPress={() => { setRequested(false); setError(null); }} style={s.link}>
            <Text style={s.linkLabel}>Request a new code</Text>
          </Pressable>
        </>
      )}
      <Pressable accessibilityRole="button" onPress={() => router.replace('/sign-in')} style={s.link}>
        <Text style={s.linkLabel}>Back to sign in</Text>
      </Pressable>
    </View>
  );
}
