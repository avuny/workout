import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { expoSecureTokenStore, revalidateLocalSession } from '../src/features/auth/session';
import { guardRoute, type LocalSession } from '../src/features/auth/sign-in';

/** Entry guard: revalidates against /auth/me; offline keeps local access, revoked clears it. */
export default function Index() {
  const [session, setSession] = useState<LocalSession | null | undefined>(undefined);
  useEffect(() => { expoSecureTokenStore().then((t) => revalidateLocalSession(t)).then((r) => setSession(r.session)).catch(() => setSession(null)); }, []);
  if (session === undefined) return <View><Text>Loading…</Text></View>;
  return <Redirect href={guardRoute(session)} />;
}
