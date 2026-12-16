import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { CatalogueLoading } from '../src/features/app-shell/catalogue-loading';
import {
  expoSecureTokenStore,
  revalidateLocalSession,
} from '../src/features/auth';
import {
  expoOnboardingStore,
  isOnboardingDue,
} from '../src/features/onboarding';
import {
  entryRoute,
  expoGuestStore,
  loadGuestSession,
} from '../src/features/auth/lib/guest';

/** Entry guard: a session or a guest gets the tabs; a revoked session clears it. */
export default function Index() {
  const [route, setRoute] = useState<
    '/(tabs)/workout' | '/sign-in' | '/onboarding/train' | null
  >(null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [revalidated, guest, onboardingDue] = await Promise.all([
        expoSecureTokenStore()
          .then((t) => revalidateLocalSession(t))
          .catch(() => ({ session: null })),
        expoGuestStore()
          .then(loadGuestSession)
          .catch(() => null),
        expoOnboardingStore()
          .then(isOnboardingDue)
          .catch(() => false),
      ]);
      // Onboarding comes first, once (F2 on issue 109): a fresh install sees the three
      // screens before the entry guard's destination, and a completion or a skip
      // is recorded so a relaunch goes straight past them.
      if (!cancelled) {
        setRoute(
          onboardingDue
            ? '/onboarding/train'
            : entryRoute(revalidated.session !== null, guest !== null),
        );
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  if (route === null) return <CatalogueLoading />;
  return <Redirect href={route} />;
}
