import { Pressable, View } from 'react-native';

import { Text } from '../text';
import { typeStyle } from '../type-scale';

/**
 * Saved-account chip (spec §7.6): a 24pt `--primary` circle carrying the
 * account's initial, the address at `meta`, and a trailing `x` that removes it.
 * The row is the account switcher on Log In, so tapping the address fills the
 * form and tapping the x removes the entry — two different actions, two
 * targets, one row. (#250: shells on the class layer — min-h-11/gap-2/px-2
 * the 44/8/8 geometry, h-6/w-6/rounded-full the 24pt circle; meta type
 * stays typeStyle because no class carries the spec role.)
 *
 * Copy is required, never defaulted (#282): the container passes the
 * already-translated select/remove accessibility labels, so no English
 * string is baked into the component for Arabic to inherit. Both targets
 * are at least 44pt in both dimensions the row allows: the select target
 * fills the 44pt row, and the remove target is min-h-11/min-w-11 rather
 * than a glyph with hitSlop.
 */
export function AvatarChip({
  label,
  selectLabel,
  removeLabel,
  onSelect,
  onRemove,
  testID,
}: {
  label: string;
  /** Accessible label for choosing this account, already translated. */
  selectLabel: string;
  /** Accessible label for removing this account, already translated. */
  removeLabel: string;
  onSelect: () => void;
  onRemove: () => void;
  testID?: string;
}) {
  const initial = label.trim().charAt(0).toUpperCase();
  return (
    <View
      testID={testID}
      className="min-h-11 flex-row items-center gap-2 rounded-pill bg-muted px-2"
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={selectLabel}
        onPress={onSelect}
        className="min-h-11 flex-1 flex-row items-center gap-2"
      >
        <View className="h-6 w-6 items-center justify-center rounded-full bg-primary">
          {/* meta at weight 800 has no spec type role; stays a style object
              under the weight-variant ruling requested in #250 step 7. */}
          <Text tone="onPrimary" style={{ ...typeStyle('meta'), fontWeight: '800' }}>
            {initial}
          </Text>
        </View>
        <Text style={typeStyle('meta')}>{label}</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={removeLabel}
        onPress={onRemove}
        className="min-h-11 min-w-11 items-center justify-center"
      >
        <Text tone="muted" style={typeStyle('meta')}>✕</Text>
      </Pressable>
    </View>
  );
}
