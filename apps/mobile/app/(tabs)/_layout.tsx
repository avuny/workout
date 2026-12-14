import { Redirect, Tabs } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { expoSecureTokenStore, revalidateLocalSession, type LocalSession } from '../../src/features/auth';
import { TabBarIcon } from '../../src/features/app-shell/tab-icon';
import { ACTIVE_TINT, INACTIVE_TINT, TABS } from '../../src/features/app-shell/tabs';

/**
 * Protected tabs: revalidates the session; no/revoked session -> sign-in, and
 * offline keeps local access. The bar itself is built from `TABS`, so the five
 * tabs, their icons and their order are one definition with one test.
 */
export default function TabsLayout() {
  const [session, setSession] = useState<LocalSession | null | undefined>(undefined);
  useEffect(() => {
    expoSecureTokenStore()
      .then((t) => revalidateLocalSession(t))
      .then((r) => setSession(r.session))
      .catch(() => setSession(null));
  }, []);
  if (session === undefined) return <View><Text>Loading…</Text></View>;
  if (!session) return <Redirect href="/sign-in" />;
  return (
    <Tabs
      // Screens stay mounted when you switch tabs, so a half-filled form or a
      // scrolled list is still there when you come back.
      detachInactiveScreens={false}
      screenOptions={{
        tabBarActiveTintColor: ACTIVE_TINT,
        tabBarInactiveTintColor: INACTIVE_TINT,
      }}
    >
      {TABS.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            tabBarIcon: ({ focused, color, size }) => (
              <TabBarIcon tab={tab} focused={focused} color={color} size={size} />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
