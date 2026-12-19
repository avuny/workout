import { Pressable, ScrollView, View } from 'react-native';
import { KitIcon } from '../../../ui/kit/icon';
import { Text } from '../../../ui/text';
import { useTheme } from '../../../ui/theme';
import { typeStyle } from '../../../ui/type-scale';
import { SettingsHeader } from './settings-header';

/**
 * One screen of options with a check on the selected one (#246). The
 * Language, Units and Theme screens are the same shape, so they share
 * this view rather than three near-identical copies of it.
 *
 * The selected row is marked twice: a check icon for sight and
 * `accessibilityState.selected` for everything else, which is also
 * what the render tests assert, so a check that stops rendering fails
 * a test instead of only a screen.
 */
export interface OptionItem {
  id: string;
  label: string;
}

export function OptionListView({
  title,
  backLabel,
  sectionLabel,
  options,
  selectedId,
  onSelect,
  onBack,
  testIDPrefix,
}: {
  title: string;
  backLabel: string;
  sectionLabel?: string;
  options: readonly OptionItem[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onBack: () => void;
  /** Each option's testID is `<prefix>-<id>`, so tests read structure, not copy. */
  testIDPrefix: string;
}) {
  const theme = useTheme();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.color.background }}
      contentContainerStyle={{
        paddingHorizontal: theme.spacing.xl,
        paddingTop: theme.spacing.lg,
        paddingBottom: theme.spacing.xxl,
        gap: theme.spacing.sm,
      }}
    >
      <SettingsHeader title={title} backLabel={backLabel} onBack={onBack} />
      {sectionLabel ? (
        <Text
          style={{
            ...typeStyle('label'),
            color: theme.color.mutedForeground,
            marginTop: theme.spacing.md,
          }}
        >
          {sectionLabel}
        </Text>
      ) : null}
      {options.map((option) => {
        const selected = option.id === selectedId;
        return (
          <Pressable
            key={option.id}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => onSelect(option.id)}
            testID={`${testIDPrefix}-${option.id}`}
            style={({ pressed }) => ({
              backgroundColor: theme.color.card,
              borderColor: theme.color.border,
              borderWidth: theme.border.hairline,
              borderRadius: theme.radius.lg,
              paddingHorizontal: theme.spacing.lg,
              minHeight: 52,
              flexDirection: 'row',
              alignItems: 'center',
              gap: theme.spacing.md,
              opacity: pressed ? 0.8 : 1,
            })}
          >
            <Text
              style={{
                ...typeStyle('rowTitle'),
                color: theme.color.foreground,
                flex: 1,
              }}
            >
              {option.label}
            </Text>
            {selected ? (
              <View testID={`${testIDPrefix}-${option.id}-check`}>
                <KitIcon
                  name="checkmark"
                  size={22}
                  color={theme.color.primaryText}
                />
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
