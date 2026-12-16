import { useRouter } from 'expo-router';

import { OnboardingStepScreen } from '../../src/features/onboarding';

/** Onboarding 2 of 3 (spec 7.3). Copy from the spec, illustration pending. */
export default function OnboardingTrackScreen() {
  const router = useRouter();
  return (
    <OnboardingStepScreen
      body="Log every set as you finish it, and see the week fill in without a spreadsheet."
      ctaLabel="Next"
      onNext={() => router.push('/onboarding/progress')}
      onSkip={() => router.replace('/sign-in')}
      step={2}
      title="Track Every Rep"
    />
  );
}
