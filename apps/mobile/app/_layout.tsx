import '../global.css';
import { Stack, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { LocaleProvider } from '../src/i18n';
import { SettingsThemeProvider } from '../src/features/settings';
import { FontGate } from '../components/ui/font-gate';
import { expoSecureTokenStore, revalidateLocalSession } from '../src/features/auth';
import { claimPendingGuestData } from '../src/features/auth/api/claim';
import { refreshEntitlementsOnLaunch } from '../src/entitlements';
import { syncOnLaunch } from '../src/sync';
import { loadGuestOwnedRows, ownClaimedRows } from '../src/features/auth/lib/guest-rows';

/**
 * On launch and every foreground, revalidate the stored session against
 * /auth/me. A server UNAUTHORIZED (revoked/expired) clears local state and
 * routes to sign-in; offline keeps local access.
 */
export default function RootLayout() {
  const router = useRouter();
  useEffect(() => {
    let cancelled = false;
    const check = async () => {
      try {
        const tokens = await expoSecureTokenStore();
        const { session, cleared } = await revalidateLocalSession(tokens);
        if (!cancelled && cleared) router.replace('/sign-in');
        // Retry a guest claim that did not land when they signed up.
        // Slice 7 (#15): refresh cached entitlements in the
        // background on launch/foreground; never blocks UI and
        // offline keeps the cache + 7-day grace. Slice 8 (#16):
        // then run one background sync pass against the fresh
        // cache — entitlement-gated, guest/no-feature sends
        // nothing, local DB stays the source of truth.
        void refreshEntitlementsOnLaunch().then(() => syncOnLaunch());
        const token = await tokens.get();
        if (token && session) {
          await claimPendingGuestData({
            token,
            userId: session.userId,
            loadRows: loadGuestOwnedRows,
            ownRows: ownClaimedRows,
          }).catch(() => undefined);
        }
      } catch { /* local guard still applies */ }
    };
    void check();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void check();
    });
    return () => { cancelled = true; sub.remove(); };
  }, [router]);
  // ThemeProvider is mounted here, not just in tests: every component that
  // reads `useTheme()` gets the context default (light) unless a provider
  // resolves the device scheme above it, which is why the dark captures came
  // back pixel-identical to the light ones. Mounting it also keeps the uniwind
  // class layer in step, because the provider is the single owner of the
  // resolved scheme.
  return (
    <SettingsThemeProvider>
      <LocaleProvider>
        {/* Inter has to be registered before any screen paints (issue 150). */}
        <FontGate>
          <Stack screenOptions={{ headerShown: false }} />
        </FontGate>
      </LocaleProvider>
    </SettingsThemeProvider>
  );
}
