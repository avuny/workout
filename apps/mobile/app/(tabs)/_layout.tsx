import { Redirect, Tabs, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TabBarIcon } from '../../src/features/app-shell/tab-icon';
import { tabsScreenOptions } from '../../src/features/app-shell/tabs-screen-options';
import { TABS } from '../../src/features/app-shell/tabs';
import {
  expoSecureTokenStore,
  revalidateLocalSession,
  type LocalSession,
} from '../../src/features/auth';
import { expoGuestStore, loadGuestSession } from '../../src/features/auth/lib/guest';
import { MinimizedWorkoutBarContainer } from '../../src/features/workouts';
import { useLocale, useTranslation } from '../../src/i18n';
import { useTheme } from '../../components/ui/theme';

/**
 * Protected tabs: revalidates the session; no/revoked session and no guest
 * marker -> sign-in, and offline keeps local access. The bar itself is built
 * from `TABS`, so the three tabs, their icons and their order are one definition
 * with one test; titles come from the app-wide locale (en/ar), and the
 * minimised workout bar (Slice 5, #13) rides above the tabs while a workout is
 * active. A guest (#7) gets the same tabs with no account; their rows carry no
 * owner until they sign up and the claim gives them one.
 *
 * History and Measure are file routes in this group with no place in the bar
 * (issue 153): they are declared here with `href: null`, which keeps the route
 * resolvable by deep link and keeps it out of the tab bar. Leaving them
 * undeclared is not the same thing - an undeclared file route in a tabs group is
 * added to the bar with default options, so both would reappear as bare tabs.
 */
export default function TabsLayout() {
  const router = useRouter();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { locale } = useLocale();
  const t = useTranslation();
  const [session, setSession] = useState<LocalSession | null | undefined>(
    undefined,
  );
  const [hasGuest, setHasGuest] = useState(false);
  useEffect(() => {
    (async () => {
      const local = await expoSecureTokenStore()
        .then((t) => revalidateLocalSession(t))
        .then((r) => r.session)
        .catch(() => null);
      const guest = await expoGuestStore().then(loadGuestSession).catch(() => null);
      setSession(local);
      setHasGuest(guest !== null);
    })();
  }, []);
  if (session === undefined)
    return (
      <View>
        <Text>{t('common.loading')}</Text>
      </View>
    );
  if (!session && !hasGuest) return <Redirect href="/sign-in" />;
  return (
    <>
      <MinimizedWorkoutBarContainer
        locale={locale}
        ownerUserId={session ? session.userId : null}
        onPress={() => router.push('/(tabs)/workout')}
      />
      <Tabs
        // Screens stay mounted when you switch tabs, so a half-filled form or a
        // scrolled list is still there when you come back.
        detachInactiveScreens={false}
        // The scenes and the bar paint from the theme, not from the
        // platform's light default: the capture gate measures this (issue 153).
        screenOptions={{
          ...tabsScreenOptions(theme),
          // The navigator header is hidden (each screen titles itself,
          // #65), so the scene takes the top safe-area inset the header
          // used to occupy; without it content slides under the clock.
          sceneStyle: {
            backgroundColor: theme.color.background,
            paddingTop: insets.top,
          },
        }}
      >
        {TABS.map((tab) => (
          <Tabs.Screen
            key={tab.name}
            name={tab.name}
            options={{
              title: t(`tabs.${tab.name}` as const),
              tabBarIcon: ({ focused, color, size }) => (
                <TabBarIcon
                  tab={tab}
                  focused={focused}
                  color={color}
                  size={size}
                />
              ),
            }}
          />
        ))}
        <Tabs.Screen name="history" options={{ href: null }} />
        <Tabs.Screen name="measure" options={{ href: null }} />
      </Tabs>
    </>
  );
}
