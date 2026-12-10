import { Redirect, Tabs } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { loadLocalSession, type LocalSession } from '../../src/features/auth/session';

export const tabs = ['profile', 'history', 'workout', 'exercises', 'measure'] as const;

/** Protected tabs: no local session -> sign-in. Reads local DB only (offline-safe). */
export default function TabsLayout() {
  const [session, setSession] = useState<LocalSession | null | undefined>(undefined);
  useEffect(() => { loadLocalSession().then(setSession).catch(() => setSession(null)); }, []);
  if (session === undefined) return <View><Text>Loading…</Text></View>;
  if (!session) return <Redirect href="/sign-in" />;
  return (
    <Tabs>
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
      <Tabs.Screen name="history" options={{ title: 'History' }} />
      <Tabs.Screen name="workout" options={{ title: 'Workout' }} />
      <Tabs.Screen name="exercises" options={{ title: 'Exercises' }} />
      <Tabs.Screen name="measure" options={{ title: 'Measure' }} />
    </Tabs>
  );
}
