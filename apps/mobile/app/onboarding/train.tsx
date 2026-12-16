import { useRouter } from 'expo-router';

import { OnboardingStepScreen, markOnboardingSeen, expoOnboardingStore } from '../../src/features/onboarding';

/**
 * Onboarding 1 of 3 (spec 7.2), the first screen, so a back swipe stays put. Skip and the
 * final action both record that onboarding has been seen, which is what makes it
 * shown-once (F2 on issue 109); the flag is cleared from Profile so it stays reachable.
 */
export default function OnboardingTrainScreen() {
  const router = useRouter();
  const finish = async () => {
    await markOnboardingSeen(await expoOnboardingStore());
    router.replace('/sign-in');
  };
  return (
    <OnboardingStepScreen
      body="Build a plan around the equipment you actually have and the days you actually train."
      ctaLabel="Next"
      onBack={() => undefined}
      onNext={() => router.push('/onboarding/track')}
      onSkip={() => { void finish(); }}
      step={1}
      title="Train Your Way"
    />
  );
}
