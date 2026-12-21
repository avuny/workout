import { Pressable, View } from 'react-native';

import { Text } from '../text';
import { typeStyle } from '../type-scale';

/**
 * Checkbox with its label as one pressable row (spec §7.6, "Remember me").
 * The tick is a `--primary` square with a `--primary-foreground` glyph rather
 * than a platform switch, because the mockup draws a box and the row has to be
 * tappable as a whole. (#250: class layer — min-h-11 the 44pt row, gap-2
 * the 8pt gap, h-5/w-5 the 20pt box, rounded-xs its 6pt radius, border the
 * hairline; label type stays typeStyle('body') because the spec role is
 * 15/22 and text-body is the five-step 14/20 — converting it would move
 * pixels, which is the one thing this conversion must not do.)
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
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={label}
      onPress={() => onChange(!checked)}
      testID={testID}
      className="min-h-11 flex-row items-center gap-2"
    >
      <View
        className={`h-5 w-5 items-center justify-center rounded-xs border ${
          checked ? 'border-primary bg-primary' : 'border-input-border bg-transparent'
        }`}
      >
        {checked ? (
          // 13/700 has no spec type role and no class size (text-xs is 12,
          // text-sm 14), so the tick keeps its style object until the
          // coordinator rules on weight-variant type (#250).
          <Text tone="onPrimary" style={{ fontSize: 13, fontWeight: '700' }}>
            ✓
          </Text>
        ) : null}
      </View>
      <Text style={typeStyle('body')}>
        {label}
      </Text>
    </Pressable>
  );
}
