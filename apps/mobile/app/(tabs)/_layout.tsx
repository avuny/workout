import { Redirect, Tabs } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { expoSecureTokenStore, revalidateLocalSession } from '../../src/features/auth';
import { expoGuestStore, loadGuestSession } from '../../src/features/auth/lib/guest';
import { TabBarIcon } from '../../src/features/app-shell/tab-icon';
import { ACTIVE_TINT, INACTIVE_TINT, TABS } from '../../src/features/app-shell/tabs';

/**
 * Protected tabs: revalidates the session; no/revoked session -> sign-in, and
 * offline keeps local access. The bar itself is built from `TABS`, so the five
 * tabs, their icons and their order are one definition with one test.
 */
export default function TabsLayout() {
  const [allowed, setAllowed] = useState<boolean | undefined>(undefined);
  useEffect(() => {
    (async () => {
      const session = await expoSecureTokenStore()
        .then((t) => revalidateLocalSession(t))
        .then((r) => r.session)
        .catch(() => null);
      const guest = await expoGuestStore().then(loadGuestSession).catch(() => null);
      setAllowed(session !== null || guest !== null);
    })();
  }, []);
  if (allowed === undefined) return <View><Text>Loading…</Text></View>;
  if (!allowed) return <Redirect href="/sign-in" />;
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
