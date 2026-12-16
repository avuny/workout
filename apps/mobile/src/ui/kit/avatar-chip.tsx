import { Pressable, View } from 'react-native';

import { Text } from '../text';
import { useTheme } from '../theme';
import { typeStyle } from '../type-scale';
import { useTranslation } from '../../i18n/use-translation';

/**
 * Saved-account chip (spec §7.6): a 24pt `--primary` circle carrying the
 * account's initial, the address at `meta`, and a trailing `x` that removes it.
 * The row is the account switcher on Log In, so tapping the address fills the
 * form and tapping the x removes the entry — two different actions, two
 * targets, one row.
 */
export function AvatarChip({
  label,
  onSelect,
  onRemove,
  testID,
}: {
  label: string;
  onSelect: () => void;
  onRemove: () => void;
  testID?: string;
}) {
  const theme = useTheme();
  const t = useTranslation();
  const initial = label.trim().charAt(0).toUpperCase();
  return (
    <View
      testID={testID}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        minHeight: 44,
        paddingHorizontal: 8,
        borderRadius: theme.radius.pill,
        backgroundColor: theme.color.muted,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('common.useLabel', { label })}
        onPress={onSelect}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}
      >
        <View
          style={{
            width: 24,
            height: 24,
            borderRadius: 12,
            backgroundColor: theme.color.primary,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text
            style={{
              ...typeStyle('meta'),
              fontWeight: '800',
              color: theme.color.primaryForeground,
            }}
          >
            {initial}
          </Text>
        </View>
        <Text style={{ ...typeStyle('meta'), color: theme.color.foreground }}>
          {label}
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('common.removeLabel', { label })}
        onPress={onRemove}
        hitSlop={8}
      >
        <Text
          style={{ ...typeStyle('meta'), color: theme.color.mutedForeground }}
        >
          ✕
        </Text>
      </Pressable>
    </View>
  );
}
