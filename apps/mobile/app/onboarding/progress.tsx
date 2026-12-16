import { useRouter } from 'expo-router';

import { OnboardingStepScreen } from '../../src/features/onboarding';

/**
 * Onboarding 3 of 3 (spec 7.4). The last screen, so the action is "Get Started"
 * rather than "Next" - there is nowhere further to go but into the app.
 */
export default function OnboardingProgressScreen() {
  const router = useRouter();
  return (
    <OnboardingStepScreen
      body="Watch the numbers move over weeks, not sessions, and know when to add weight."
      ctaLabel="Get Started"
      onNext={() => router.replace('/sign-in')}
      onSkip={() => router.replace('/sign-in')}
      step={3}
      title="See Your Progress"
    />
  );
}
