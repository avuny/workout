import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import {
  expoSecureTokenStore,
  loadLocalSession,
  profileSignOutAr,
  profileSignOutEn,
  signOut,
  type LocalSession,
} from '../../src/features/auth';
import { useLocale } from '../../src/i18n';
import { expoOnboardingStore, resetOnboarding } from '../../src/features/onboarding';
import {
  LinkedProvidersSection,
  linkedProvidersAr,
  linkedProvidersEn,
} from '../../src/features/profile';

/**
 * Profile tab. Sign-out is a two-step flow (#8 criterion 8): tapping
 * Sign out only opens the confirmation, which explains what happens
 * to local data before anything is revoked or cleared. Confirming is
 * single-flight, shows an error and stays open on failure, and only
 * navigates to sign-in after sign-out succeeds.
 */
export default function ProfileScreen() {
  const router = useRouter();
  const { locale } = useLocale();
  const copy = locale === 'ar' ? profileSignOutAr : profileSignOutEn;
  const providersCopy = locale === 'ar' ? linkedProvidersAr : linkedProvidersEn;
  const [session, setSession] = useState<LocalSession | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [confirmingSignOut, setConfirmingSignOut] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Synchronous busy flag: a double-tap in the same tick is dropped,
  // not queued behind the first sign-out.
  const signOutInFlight = useRef(false);

  useEffect(() => { loadLocalSession().then(setSession).catch(() => setSession(null)); }, []);
  useEffect(() => {
    expoSecureTokenStore()
      .then((store) => store.get())
      .then(setToken)
      .catch(() => setToken(null));
  }, []);

  async function onConfirmSignOut() {
    if (signOutInFlight.current) return;
    signOutInFlight.current = true;
    setSigningOut(true);
    setError(null);
    try {
      await signOut(await expoSecureTokenStore());
      router.replace('/sign-in');
    } catch {
      // Close only on success: keep the confirmation open with the
      // error shown so the user can retry or stay signed in.
      setError(copy.error);
      setSigningOut(false);
    } finally {
      signOutInFlight.current = false;
    }
  }

  return (
    <View>
      <Text>{copy.title}</Text>
      {session ? <Text>{session.username ? `@${session.username} · ` : ''}{session.email}</Text> : null}
      {session && !session.emailVerified ? (
        <Pressable accessibilityRole="button" onPress={() => router.push('/verify-email')}>
          <Text>{copy.verifyEmail}</Text>
        </Pressable>
      ) : null}
      {session ? <LinkedProvidersSection copy={providersCopy} token={token} /> : null}
      {/* The other half of F2 (issue 109): onboarding is shown once, and this is how
          it is reachable again afterwards. The label is English in both locales
          because the app has no translated copy yet - recorded on the U6 pull request. */}
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          void (async () => {
            await resetOnboarding(await expoOnboardingStore());
            router.push('/onboarding/train');
          })();
        }}
      >
        <Text>Show onboarding again</Text>
      </Pressable>
      <Text>{copy.hint}</Text>
      {confirmingSignOut ? (
        <View>
          <Text>{copy.confirmTitle}</Text>
          <Text>{copy.confirmBody}</Text>
          <Text>{copy.confirmSavedAccount}</Text>
          {error ? <Text>{error}</Text> : null}
          <Pressable
            accessibilityRole="button"
            disabled={signingOut}
            onPress={() => void onConfirmSignOut()}
          >
            <Text>{signingOut ? copy.signingOut : copy.confirmYes}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            disabled={signingOut}
            onPress={() => { setConfirmingSignOut(false); setError(null); }}
          >
            <Text>{copy.confirmNo}</Text>
          </Pressable>
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          onPress={() => { setConfirmingSignOut(true); setError(null); }}
        >
          <Text>{copy.signOut}</Text>
        </Pressable>
      )}
    </View>
  );
}
