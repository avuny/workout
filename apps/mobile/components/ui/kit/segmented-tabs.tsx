import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Pressable, View } from 'react-native';

import { useRestyle } from '../restyle';
import { Text } from '../text';

/**
 * The restyled segmented control (issue 150 stage 2, spec §FORM "Segmented Log
 * In / Sign Up"): a neutral track with 4pt padding, a white pill under the
 * active label with a soft shadow, and an indicator that slides with a spring
 * rather than jumping.
 *
 * **Animation is `Animated` from react-native, not Reanimated, and that is a
 * recorded departure.** The spec asks for a Reanimated spring. Stage 1 added
 * Reanimated and then dropped it: its Gradle config could not resolve
 * `react-native-worklets` under pnpm's strict layout, and the workaround that
 * got past that broke the CMake link, which is worse than the original failure.
 * The visible behaviour here is the same spring on the same curve; what is lost
 * is running the animation on the UI thread. When Reanimated lands with a build
 * that survives `assembleRelease`, this component's indicator swaps over and
 * nothing else changes.
 *
 * Selection haptic per the spec, and `Reduce Motion` is respected: with it on,
 * the pill moves instantly instead of springing.
 *
 * **Caller contract for fewer than two options (issue 167): both counts are
 * reachable and neither throws.** One option renders that segment with no
 * sliding indicator — there is nowhere for it to slide, and a one-element
 * `interpolate` range is what React Native rejects at render. Zero options
 * renders the empty track with no indicator and no tabs, so a caller whose
 * options come from a list that can be empty degrades to an empty control
 * rather than a crash; deciding whether an empty control should be on screen
 * at all stays the caller's call, which is why this renders instead of
 * throwing a contract error.
 */
export function SegmentedTabs<T extends string>({
  options,
  value,
  onChange,
  reduceMotion = false,
  testID,
}: {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (next: T) => void;
  reduceMotion?: boolean;
  testID?: string;
}): ReactNode {
  const { palette, type, spacing } = useRestyle();
  const [trackWidth, setTrackWidth] = useState(0);
  const index = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );
  const position = useRef(new Animated.Value(index)).current;

  useEffect(() => {
    if (reduceMotion || trackWidth === 0) {
      position.setValue(index);
      return;
    }
    Animated.spring(position, {
      toValue: index,
      useNativeDriver: true,
      friction: 9,
      tension: 90,
    }).start();
  }, [index, position, reduceMotion, trackWidth]);

  const padding = spacing.unit;
  // Short-circuit below two options (issue 167): zero options would divide
  // by zero, and one option has no indicator to size.
  const segmentWidth =
    trackWidth > 0 && options.length > 1 ? (trackWidth - padding * 2) / options.length : 0;

  return (
    <View
      accessibilityRole="tablist"
      testID={testID}
      onLayout={(event) => setTrackWidth(event.nativeEvent.layout.width)}
      // #250: shell on the class layer — h-12 is the 48pt track,
      // rounded-pill radius.pill, bg-restyle-field the track fill and p-1
      // spacing.unit, the values the style object carried.
      className="h-12 flex-row items-center rounded-pill bg-restyle-field p-1"
    >
      {options.length > 1 && segmentWidth > 0 ? (
        <Animated.View
          testID="segmented-tabs-indicator"
          pointerEvents="none"
          // #250: shell on the class layer — the 4pt insets are
          // spacing.unit, rounded-pill radius.pill, bg-restyle-sheet the
          // pill fill. The measured segment width, the shadow and the
          // animated transform stay in the style object: no class carries
          // a measured width or this shadow.
          className="absolute bottom-1 left-1 top-1 rounded-pill bg-restyle-sheet"
          style={{
            width: segmentWidth,
            shadowColor: palette.shadow,
            shadowOpacity: 0.08,
            shadowRadius: 6,
            shadowOffset: { width: 0, height: 2 },
            transform: [
              {
                translateX: position.interpolate({
                  inputRange: options.map((_, i) => i),
                  outputRange: options.map((_, i) => i * segmentWidth),
                }),
              },
            ],
          }}
        />
      ) : null}
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => {
              if (option.value === value) return;
              void import('expo-haptics')
                .then((haptics) => haptics.selectionAsync())
                .catch(() => undefined);
              onChange(option.value);
            }}
            className="h-full flex-1 items-center justify-center"
          >
            <Text
              style={{
                ...type.label,
                fontWeight: active ? '700' : '600',
                color: active ? palette.text : palette.muted,
              }}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
