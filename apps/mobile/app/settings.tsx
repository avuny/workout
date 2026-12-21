import { useRouter } from 'expo-router';
import {
  expoOnboardingStore,
  resetOnboarding,
} from '../src/features/onboarding';
import { SettingsScreen } from '../src/features/settings';

/**
 * Settings route (#246). Pushed over the tabs from the Profile tab's
 * gear, so it is a sibling of the tabs group rather than a sixth tab:
 * the tab count is a recorded decision and this is not a destination.
 *
 * The container owns data and the view owns layout; this route owns
 * navigation only, which is the same split every other route in the app
 * uses.
 */
export default function Screen() {
  const router = useRouter();
  return (
    <SettingsScreen
      onBack={() => router.back()}
      onOpenLanguage={() => router.push('/settings/language')}
      onOpenUnits={() => router.push('/settings/units')}
      onOpenTheme={() => router.push('/settings/theme')}
      onGettingStarted={() => {
        void (async () => {
          await resetOnboarding(await expoOnboardingStore());
          router.push('/onboarding/train');
        })();
      }}
    />
  );
}
