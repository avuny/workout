import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { useTopInsetPadding } from '../../../ui/screen-inset';
import { resendEmailOtp, verifyEmailOtp } from '../api/register';
import { expoSecureTokenStore } from '../lib/session';

/**
 * Email OTP entry (books verify-otp pattern: countdown-gated resend).
 * Verification never blocks local use: "Continue to app" always available.
 *
 * Fourth screen on the uniwind class layer (#65 screen migration): every style
 * below is a class string naming a semantic role (`bg-background`,
 * `text-foreground`, `text-muted-foreground`, `border-muted-foreground`), and
 * the spacing/type values are the exact ones `authStyles` carried
 * (p-6 = spacing.xl, gap-3 = spacing.md, py-2 = spacing.sm, py-3 =
 * spacing.md, text-2xl = type.heading, text-sm = type.body,
 * text-[17px] = type.title), so this is a layer migration, not a redesign.
 *
 * It was the last screen on the static light palette, and the captures showed
 * what that cost: in the dark leg the surface stayed light and only the
 * placeholder text flipped to near-white, so it read as blank. The class layer
 * follows the resolved variant, which is the fix.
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
  const topPadding = useTopInsetPadding();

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
    <View className="flex-1 gap-3 bg-background p-6" style={topPadding}>
      <Text className="text-2xl font-bold text-foreground">Verify your email</Text>
      {emailSent
        ? <Text className="text-sm text-muted-foreground">We sent a 6-digit code to your email.</Text>
        : <Text className="text-sm text-muted-foreground">Email delivery is not configured yet, so no code was sent. You can verify later from Profile.</Text>}
      <TextInput accessibilityLabel="Verification code" className="border-b border-muted-foreground py-2 text-sm text-foreground"
        keyboardType="number-pad" maxLength={6} onChangeText={setCode} placeholder="6-digit code" value={code} />
      {error ? <Text accessibilityRole="alert" className="text-sm font-semibold text-foreground">{error}</Text> : null}
      <Pressable accessibilityRole="button" className="items-center py-3" disabled={busy || code.trim().length !== 6} onPress={onVerify}>
        <Text className="text-[17px] font-semibold text-foreground">{busy ? 'Verifying…' : 'Verify'}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" className="items-center py-2" disabled={busy || secondsLeft > 0} onPress={onResend}>
        <Text className="text-sm text-muted-foreground">{secondsLeft > 0 ? `Resend code in ${secondsLeft}s` : 'Resend code'}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" className="items-center py-2" onPress={() => router.replace('/(tabs)/workout')}>
        <Text className="text-sm text-muted-foreground">Continue to app</Text>
      </Pressable>
    </View>
  );
}
