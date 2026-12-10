import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { loadLocalSession } from '../src/features/auth/session';
import { guardRoute, type LocalSession } from '../src/features/auth/sign-in';

/** Entry guard: local DB decides, so offline relaunch keeps signed-in access. */
export default function Index() {
  const [session, setSession] = useState<LocalSession | null | undefined>(undefined);
  useEffect(() => { loadLocalSession().then(setSession).catch(() => setSession(null)); }, []);
  if (session === undefined) return <View><Text>Loading…</Text></View>;
  return <Redirect href={guardRoute(session)} />;
}
