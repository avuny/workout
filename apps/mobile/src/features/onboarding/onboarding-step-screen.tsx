import { useMemo } from 'react';
import { PanResponder, Pressable, View } from 'react-native';

import { useBottomInsetPadding, useTopInsetPadding } from '../../../components/ui/screen-inset';
import { Text } from '../../../components/ui/text';
import { PrimaryButton } from '../../../components/ui/kit';
import { radius } from '../../../components/ui/tokens';
import { typeStyle } from '../../../components/ui/type-scale';
import { useTranslation } from '../../i18n/use-translation';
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

const STEP_KEYS = {
  1: { title: 'onboarding.train.title', body: 'onboarding.train.body', cta: 'onboarding.next' },
  2: { title: 'onboarding.track.title', body: 'onboarding.track.body', cta: 'onboarding.next' },
  3: { title: 'onboarding.progress.title', body: 'onboarding.progress.body', cta: 'onboarding.getStarted' },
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
  const title = t(STEP_KEYS[step].title);
  const body = t(STEP_KEYS[step].body);
  const ctaLabel = t(STEP_KEYS[step].cta);
  const topPadding = useTopInsetPadding();
  const bottomPadding = useBottomInsetPadding();
  // F1: the slide moves on the button and on a horizontal swipe, forwards and
  // back. PanResponder is react-native's own, so no gesture dependency is added
  // for three fixed screens; the decision lives in `decideSwipe` and is tested
  // there rather than through a simulated device gesture.
  const swipe = useMemo(
    () => PanResponder.create(makeSwipeHandlers({ onNext, onBack })).panHandlers,
    [onNext, onBack],
  );
  return (
    <View
      className="flex-1 gap-6 bg-background p-6"
      // Bottom inset as well as top: the actions anchor to the bottom, so
      // without it Skip sits under the system navigation bar (agent-024
      // capture review at 21467a25).
      style={{ ...topPadding, ...bottomPadding }}
      {...swipe}
    >
      <View
        accessibilityLabel={t('onboarding.illustration', { title })}
        className="w-full border border-border bg-illustration"
        style={{ aspectRatio: 4 / 3, borderRadius: radius.lg + 4 }}
        testID={`onboarding-illustration-${step}`}
      />
      <View className="gap-3">
        {/* Spec section 11 point 5: hierarchy from the type roles, not raw
            sizes typed in the screen - onboardingTitle is 28/800/34/-0.3 and
            body is 15/400/22 (spec section 3), which the class strings
            approximated without line height or tracking. */}
        <Text className="text-center text-foreground" style={typeStyle('onboardingTitle')}>
          {title}
        </Text>
        <Text className="text-center text-muted-foreground" style={typeStyle('body')}>
          {body}
        </Text>
      </View>
      {/* Actions anchor to the bottom of the screen rather than trailing the
          copy, so the primary sits where a thumb expects it on tall devices
          and the three captures differ only in copy and dots. */}
      <View className="flex-1" />
      <View className="flex-row items-center justify-center gap-2" testID="onboarding-dots">
        {STEPS.map((dot) => (
          <View
            key={dot}
            accessibilityRole="image"
            accessibilityLabel={dot === step ? t('onboarding.stepOfCurrent', { step: dot, total: 3 }) : t('onboarding.stepOf', { step: dot, total: 3 })}
            className={dot === step ? 'bg-primary' : 'bg-border'}
            testID={dot === step ? 'onboarding-dot-active' : `onboarding-dot-${dot}`}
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
        <PrimaryButton title={ctaLabel} onPress={onNext} testID={`onboarding-next-${step}`} />
        <Pressable
          accessibilityRole="button"
          onPress={onSkip}
          style={({ pressed }) => ({
            // Demoted to a text link (section 11 point 2), not demoted out
            // of reach: a 44pt target around 15pt text.
            minHeight: 44,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: pressed ? 0.6 : 1,
          })}
          testID={`onboarding-skip-${step}`}
        >
          <Text className="text-center text-muted-foreground underline" style={typeStyle('link')}>
            {t('onboarding.skip')}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
