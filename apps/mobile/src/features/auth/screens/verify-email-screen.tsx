import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { authStyles as s } from './auth-styles';
import { resendEmailOtp, verifyEmailOtp } from '../api/register';
import { expoSecureTokenStore } from '../lib/session';

/**
 * Email OTP entry (books verify-otp pattern: countdown-gated resend).
 * Verification never blocks local use: "Continue to app" always available.
 */
export default function VerifyEmailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ challengeId?: string; emailSent?: string; resendAvailableAt?: string }>();
  const [challengeId, setChallengeId] = useState(params.challengeId ?? '');
  const [emailSent, setEmailSent] = useState(params.emailSent === '1');
  const [resendAt, setResendAt] = useState(params.resendAvailableAt ?? '');
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);

  useEffect(() => {
    const tick = () => setSecondsLeft(Math.max(0, Math.ceil((new Date(resendAt).getTime() - Date.now()) / 1000)));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [resendAt]);

  async function onVerify() {
    setBusy(true); setError(null);
    const tokens = await expoSecureTokenStore();
    const token = await tokens.get();
    if (!token) { setBusy(false); router.replace('/sign-in'); return; }
    const result = await verifyEmailOtp(token, challengeId, code.trim());
    setBusy(false);
    if (!result.ok) { setError(result.message); return; }
    router.replace('/(tabs)/workout');
  }

  async function onResend() {
    setBusy(true); setError(null);
    const tokens = await expoSecureTokenStore();
    const token = await tokens.get();
    if (!token) { setBusy(false); router.replace('/sign-in'); return; }
    const result = await resendEmailOtp(token);
    setBusy(false);
    if (!result.ok) { setError(result.message); return; }
    setChallengeId(result.data.otp.challengeId);
    setEmailSent(result.data.verificationEmailSent);
    setResendAt(result.data.otp.resendAvailableAt);
  }

  return (
    <View style={s.screen}>
      <Text style={s.heading}>Verify your email</Text>
      {emailSent
        ? <Text style={s.body}>We sent a 6-digit code to your email.</Text>
        : <Text style={s.body}>Email delivery is not configured yet, so no code was sent. You can verify later from Profile.</Text>}
      <TextInput accessibilityLabel="Verification code" keyboardType="number-pad"
        maxLength={6} onChangeText={setCode} placeholder="6-digit code" style={s.input} value={code} />
      {error ? <Text accessibilityRole="alert" style={s.error}>{error}</Text> : null}
      <Pressable accessibilityRole="button" disabled={busy || code.trim().length !== 6} onPress={onVerify} style={s.button}>
        <Text style={s.buttonLabel}>{busy ? 'Verifying…' : 'Verify'}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" disabled={busy || secondsLeft > 0} onPress={onResend} style={s.link}>
        <Text style={s.linkLabel}>{secondsLeft > 0 ? `Resend code in ${secondsLeft}s` : 'Resend code'}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => router.replace('/(tabs)/workout')} style={s.link}>
        <Text style={s.linkLabel}>Continue to app</Text>
      </Pressable>
    </View>
  );
}
