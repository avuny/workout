import { useMemo } from 'react';
import { PanResponder, Pressable, View } from 'react-native';

import { useTranslation } from '../../i18n/use-translation';
import { useTopInsetPadding } from '../../ui/screen-inset';
import { Text } from '../../ui/text';
import { PrimaryButton } from '../../ui/kit';
import { radius } from '../../ui/tokens';
import { makeSwipeHandlers } from './swipe';

/**
 * The three onboarding screens of spec 7.2-4, as one component.
 *
 * One component and three routes, because the screens differ only in their
 * copy, their step and the last screen's call to action. A single component
 * keeps the dots, the card and the two actions identical across the three,
 * which is what makes the captures comparable.
 *
 * The illustration card is deliberately empty. The assets are not in the repo
 * and the brief says not to invent artwork, so the card renders its panel -
 * full width, 4:3, radius 20, the 1px border over the illustration fill - and
 * nothing inside it. When Khaled's illustrations arrive they go in that panel
 * and no screen changes.
 *
 * The active dot uses the primary token: the spec calls the role "accent" and
 * the class layer has no accent colour of its own, so this is the brand green
 * the mockups draw rather than a new value.
 */
export type OnboardingStep = 1 | 2 | 3;

const STEPS: OnboardingStep[] = [1, 2, 3];

/** Catalogue keys per step (#131): the copy lives in contracts, not routes. */
const STEP_KEYS = {
  1: {
    title: 'onboarding.train.title',
    body: 'onboarding.train.body',
    cta: 'onboarding.next',
  },
  2: {
    title: 'onboarding.track.title',
    body: 'onboarding.track.body',
    cta: 'onboarding.next',
  },
  3: {
    title: 'onboarding.progress.title',
    body: 'onboarding.progress.body',
    cta: 'onboarding.getStarted',
  },
} as const;

export function OnboardingStepScreen({
  step,
  onNext,
  onBack,
  onSkip,
}: {
  step: OnboardingStep;
  onNext: () => void;
  onBack: () => void;
  onSkip: () => void;
}): React.JSX.Element {
  const t = useTranslation();
  const keys = STEP_KEYS[step];
  const title = t(keys.title);
  const topPadding = useTopInsetPadding();
  // F1: the slide moves on the button and on a horizontal swipe, forwards and
  // back. PanResponder is react-native's own, so no gesture dependency is added
  // for three fixed screens; the decision lives in `decideSwipe` and is tested
  // there rather than through a simulated device gesture.
  const swipe = useMemo(
    () =>
      PanResponder.create(makeSwipeHandlers({ onNext, onBack })).panHandlers,
    [onNext, onBack],
  );
  return (
    <View
      className="flex-1 gap-6 bg-background p-6"
      style={topPadding}
      {...swipe}
    >
      <View
        accessibilityLabel={t('onboarding.illustration', { title })}
        className="w-full border border-border bg-illustration"
        style={{ aspectRatio: 4 / 3, borderRadius: radius.lg + 4 }}
        testID={`onboarding-illustration-${step}`}
      />
      <View className="gap-3">
        <Text className="text-center text-[28px] font-extrabold text-foreground">
          {title}
        </Text>
        <Text className="text-center text-[15px] text-muted-foreground">
          {t(keys.body)}
        </Text>
      </View>
      <View
        className="flex-row items-center justify-center gap-2"
        testID="onboarding-dots"
      >
        {STEPS.map((dot) => (
          <View
            key={dot}
            accessibilityRole="image"
            accessibilityLabel={
              dot === step
                ? t('onboarding.stepOfCurrent', {
                    step: dot,
                    total: STEPS.length,
                  })
                : t('onboarding.stepOf', { step: dot, total: STEPS.length })
            }
            className={dot === step ? 'bg-primary' : 'bg-border'}
            testID={
              dot === step ? 'onboarding-dot-active' : `onboarding-dot-${dot}`
            }
            // The class layer carries the colour so no raw literal lands in a
            // screen; only the geometry is here, and the active dot is the
            // 20x6 pill the spec asks for.
            style={
              dot === step
                ? { width: 20, height: 6, borderRadius: radius.pill }
                : { width: 6, height: 6, borderRadius: radius.pill }
            }
          />
        ))}
      </View>
      <View className="gap-3">
        <PrimaryButton
          title={t(keys.cta)}
          onPress={onNext}
          testID={`onboarding-next-${step}`}
        />
        <Pressable
          accessibilityRole="button"
          onPress={onSkip}
          testID={`onboarding-skip-${step}`}
        >
          <Text className="text-center text-[15px] text-muted-foreground underline">
            {t('onboarding.skip')}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
