import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { expoSecureTokenStore, revalidateLocalSession } from '../src/features/auth';
import { entryRoute, expoGuestStore, loadGuestSession } from '../src/features/auth/lib/guest';

/** Entry guard: a session or a guest gets the tabs; a revoked session clears it. */
export default function Index() {
  const [route, setRoute] = useState<'/(tabs)/workout' | '/sign-in' | null>(null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [revalidated, guest] = await Promise.all([
        expoSecureTokenStore().then((t) => revalidateLocalSession(t)).catch(() => ({ session: null })),
        expoGuestStore().then(loadGuestSession).catch(() => null),
      ]);
      if (!cancelled) setRoute(entryRoute(revalidated.session !== null, guest !== null));
    })();
    return () => { cancelled = true; };
  }, []);
  if (route === null) return <View><Text>Loading…</Text></View>;
  return <Redirect href={route} />;
}
