import { Pressable, View } from 'react-native';

import { Text } from '../text';
import { useTheme } from '../theme';
import { typeStyle } from '../type-scale';

/**
 * Segmented control (spec §6): full width, 44pt, `--muted` track, 4pt inner
 * padding, the active segment a `--card` pill. Used once, on the auth screens,
 * to swap Log In and Sign Up — which is why it takes labels and a value rather
 * than children.
 */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  testID,
}: {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (next: T) => void;
  testID?: string;
}) {
  const theme = useTheme();
  return (
    <View
      accessibilityRole="tablist"
      testID={testID}
      style={{
        flexDirection: 'row',
        height: 44,
        borderRadius: theme.radius.pill,
        backgroundColor: theme.color.muted,
        padding: 4,
        gap: 4,
      }}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(option.value)}
            style={{
              flex: 1,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: theme.radius.pill,
              backgroundColor: active ? theme.color.card : 'transparent',
            }}
          >
            <Text
              style={{
                ...typeStyle('body'),
                fontWeight: active ? '700' : '600',
                color: active ? theme.color.foreground : theme.color.mutedForeground,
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
