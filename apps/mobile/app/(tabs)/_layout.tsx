import { Redirect, Tabs, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { expoSecureTokenStore, revalidateLocalSession, type LocalSession } from '../../src/features/auth';
import { MinimizedWorkoutBarContainer } from '../../src/features/workouts';

export const tabs = ['profile', 'history', 'workout', 'exercises', 'measure'] as const;

/** Protected tabs: revalidates session; no/revoked session -> sign-in, offline keeps local access. */
export default function TabsLayout() {
  const router = useRouter();
  const [session, setSession] = useState<LocalSession | null | undefined>(undefined);
  useEffect(() => { expoSecureTokenStore().then((t) => revalidateLocalSession(t)).then((r) => setSession(r.session)).catch(() => setSession(null)); }, []);
  if (session === undefined) return <View><Text>Loading…</Text></View>;
  if (!session) return <Redirect href="/sign-in" />;
  return (
    <>
    <MinimizedWorkoutBarContainer ownerUserId={session.userId} onPress={() => router.push('/(tabs)/workout')} />
    <Tabs>
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
      <Tabs.Screen name="history" options={{ title: 'History' }} />
      <Tabs.Screen name="workout" options={{ title: 'Workout' }} />
      <Tabs.Screen name="exercises" options={{ title: 'Exercises' }} />
      <Tabs.Screen name="measure" options={{ title: 'Measure' }} />
    </Tabs>
    </>
  );
}
