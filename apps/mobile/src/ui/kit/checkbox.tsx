import { Pressable, View } from 'react-native';

import { Text } from '../text';
import { useTheme } from '../theme';
import { typeStyle } from '../type-scale';

/**
 * Checkbox with its label as one pressable row (spec §7.6, "Remember me").
 * The tick is a `--primary` square with a `--primary-foreground` glyph rather
 * than a platform switch, because the mockup draws a box and the row has to be
 * tappable as a whole.
 */
export function Checkbox({
  checked,
  onChange,
  label,
  testID,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  testID?: string;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={label}
      onPress={() => onChange(!checked)}
      testID={testID}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 }}
    >
      <View
        style={{
          width: 20,
          height: 20,
          borderRadius: 6,
          borderWidth: theme.border.hairline,
          borderColor: checked ? theme.color.primary : theme.color.inputBorder,
          backgroundColor: checked ? theme.color.primary : 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {checked ? (
          <Text style={{ color: theme.color.primaryForeground, fontSize: 13, fontWeight: '700' }}>✓</Text>
        ) : null}
      </View>
      <Text style={{ ...typeStyle('body'), color: theme.color.foreground }}>{label}</Text>
    </Pressable>
  );
}
