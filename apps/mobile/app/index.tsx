import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { expoSecureTokenStore, revalidateLocalSession } from '../src/features/auth';
import { expoOnboardingStore, isOnboardingDue } from '../src/features/onboarding';
import { entryDestination, expoGuestStore, loadGuestSession } from '../src/features/auth/lib/guest';

/** Entry guard: a session or a guest gets the tabs; a revoked session clears it. */
export default function Index() {
  const [route, setRoute] = useState<'/(tabs)/workout' | '/sign-in' | '/onboarding/train' | null>(null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [revalidated, guest, onboardingDue] = await Promise.all([
        expoSecureTokenStore().then((t) => revalidateLocalSession(t)).catch(() => ({ session: null })),
        expoGuestStore().then(loadGuestSession).catch(() => null),
        expoOnboardingStore().then(isOnboardingDue).catch(() => false),
      ]);
      // Onboarding comes first for a genuinely first run (F2 on issue 109), and
      // only for one: an existing session or a guest has already chosen to use
      // the app, so they go straight to the tabs (issue 171).
      if (!cancelled) {
        setRoute(
          entryDestination({
            hasSession: revalidated.session !== null,
            hasGuest: guest !== null,
            onboardingDue,
          }),
        );
      }
    })();
    return () => { cancelled = true; };
  }, []);
  if (route === null) return <View><Text>Loading…</Text></View>;
  return <Redirect href={route} />;
}
