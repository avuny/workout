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
  const { palette, radius, type, spacing } = useRestyle();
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
  const segmentWidth = trackWidth > 0 ? (trackWidth - padding * 2) / options.length : 0;

  return (
    <View
      accessibilityRole="tablist"
      testID={testID}
      onLayout={(event) => setTrackWidth(event.nativeEvent.layout.width)}
      style={{
        height: 48,
        borderRadius: radius.pill,
        backgroundColor: palette.field,
        padding,
        flexDirection: 'row',
        alignItems: 'center',
      }}
    >
      {segmentWidth > 0 ? (
        <Animated.View
          testID="segmented-tabs-indicator"
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: padding,
            top: padding,
            bottom: padding,
            width: segmentWidth,
            borderRadius: radius.pill,
            backgroundColor: palette.sheet,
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
            style={{ flex: 1, height: '100%', alignItems: 'center', justifyContent: 'center' }}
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
