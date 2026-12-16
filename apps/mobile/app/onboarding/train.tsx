import { useRouter } from 'expo-router';

import { OnboardingStepScreen } from '../../src/features/onboarding';

/** Onboarding 1 of 3 (spec 7.2). Copy from the spec, illustration pending. */
export default function OnboardingTrainScreen() {
  const router = useRouter();
  return (
    <OnboardingStepScreen
      body="Build a plan around the equipment you actually have and the days you actually train."
      ctaLabel="Next"
      onNext={() => router.push('/onboarding/track')}
      onSkip={() => router.replace('/sign-in')}
      step={1}
      title="Train Your Way"
    />
  );
}
