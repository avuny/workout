import { useRouter } from 'expo-router';

import { OnboardingStepScreen, markOnboardingSeen, expoOnboardingStore } from '../../src/features/onboarding';

/**
 * Onboarding 3 of 3 (spec 7.4), the last screen, so the action finishes rather than advancing. Skip and the
 * final action both record that onboarding has been seen, which is what makes it
 * shown-once (F2 on issue 109); the flag is cleared from Profile so it stays reachable.
 */
export default function OnboardingProgressScreen() {
  const router = useRouter();
  const finish = async () => {
    await markOnboardingSeen(await expoOnboardingStore());
    router.replace('/sign-in');
  };
  return (
    <OnboardingStepScreen
      body="Watch the numbers move over weeks, not sessions, and know when to add weight."
      ctaLabel="Get Started"
      onBack={() => router.back()}
      onNext={() => { void finish(); }}
      onSkip={() => { void finish(); }}
      step={3}
      title="See Your Progress"
    />
  );
}
