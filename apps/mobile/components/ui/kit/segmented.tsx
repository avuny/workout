import { Pressable, View } from 'react-native';

import { Text } from '../text';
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
  return (
    <View
      accessibilityRole="tablist"
      testID={testID}
      className="h-11 flex-row gap-1 rounded-pill bg-muted p-1"
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(option.value)}
            className={`flex-1 items-center justify-center rounded-pill ${
              active ? 'bg-card' : 'bg-transparent'
            }`}
          >
            {/* Label type is spec body 15/22 at weight 700/600; no type
                role carries those weights and a font-bold class would lose
                to the style object (uniwind puts style last), so the label
                keeps its style object pending the coordinator ruling on
                weight-variant type (#250). Colour rides the tone. */}
            <Text
              tone={active ? 'default' : 'muted'}
              style={{ ...typeStyle('body'), fontWeight: active ? '700' : '600' }}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
