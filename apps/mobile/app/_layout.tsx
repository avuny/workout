import { Stack, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { expoSecureTokenStore, revalidateLocalSession } from '../src/features/auth';
import { LocaleProvider } from '../src/i18n';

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
        const { cleared } = await revalidateLocalSession(await expoSecureTokenStore());
        if (!cancelled && cleared) router.replace('/sign-in');
      } catch { /* local guard still applies */ }
    };
    void check();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void check();
    });
    return () => { cancelled = true; sub.remove(); };
  }, [router]);
  return (
    <LocaleProvider>
      <Stack screenOptions={{ headerShown: false }} />
    </LocaleProvider>
  );
}
