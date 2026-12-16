import { useRouter } from 'expo-router';

import { OnboardingStepScreen, markOnboardingSeen, expoOnboardingStore } from '../../src/features/onboarding';

/**
 * Onboarding 2 of 3 (spec 7.3), a back swipe returns to the previous slide. Skip and the
 * final action both record that onboarding has been seen, which is what makes it
 * shown-once (F2 on issue 109); the flag is cleared from Profile so it stays reachable.
 */
export default function OnboardingTrackScreen() {
  const router = useRouter();
  const finish = async () => {
    await markOnboardingSeen(await expoOnboardingStore());
    router.replace('/sign-in');
  };
  return (
    <OnboardingStepScreen
      body="Log every set as you finish it, and see the week fill in without a spreadsheet."
      ctaLabel="Next"
      onBack={() => router.back()}
      onNext={() => router.push('/onboarding/progress')}
      onSkip={() => { void finish(); }}
      step={2}
      title="Track Every Rep"
    />
  );
}
