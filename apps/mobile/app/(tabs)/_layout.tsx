import { Redirect, Tabs, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { expoSecureTokenStore, revalidateLocalSession, type LocalSession } from '../../src/features/auth';
import { MinimizedWorkoutBarContainer } from '../../src/features/workouts';
import { tabTitles, useLocale } from '../../src/i18n';

export const tabs = ['profile', 'history', 'workout', 'exercises', 'measure'] as const;

/** Protected tabs: revalidates session; no/revoked session -> sign-in, offline keeps local access. */
export default function TabsLayout() {
  const router = useRouter();
  const { locale } = useLocale();
  const titles = tabTitles[locale];
  const [session, setSession] = useState<LocalSession | null | undefined>(undefined);
  useEffect(() => { expoSecureTokenStore().then((t) => revalidateLocalSession(t)).then((r) => setSession(r.session)).catch(() => setSession(null)); }, []);
  if (session === undefined) return <View><Text>{titles.loading}</Text></View>;
  if (!session) return <Redirect href="/sign-in" />;
  return (
    <>
    <MinimizedWorkoutBarContainer locale={locale} ownerUserId={session.userId} onPress={() => router.push('/(tabs)/workout')} />
    <Tabs>
      <Tabs.Screen name="profile" options={{ title: titles.profile }} />
      <Tabs.Screen name="history" options={{ title: titles.history }} />
      <Tabs.Screen name="workout" options={{ title: titles.workout }} />
      <Tabs.Screen name="exercises" options={{ title: titles.exercises }} />
      <Tabs.Screen name="measure" options={{ title: titles.measure }} />
    </Tabs>
    </>
  );
}
