import { Pressable, View } from 'react-native';
import { KitIcon } from '../../../ui/kit/icon';
import { Text } from '../../../ui/text';
import { useTheme } from '../../../ui/theme';
import { typeStyle } from '../../../ui/type-scale';

/**
 * Back chevron plus a title, drawn by the screen itself.
 *
 * The root layout hides the navigator header app-wide (`app/_layout.tsx`,
 * `headerShown: false`), so every pushed screen draws its own. This is
 * that header for the settings stack (#246), and it is the only shared
 * piece of chrome in the feature: three of the four screens are the
 * same list of options under it.
 */
export function SettingsHeader({
  title,
  backLabel,
  onBack,
}: {
  title: string;
  backLabel: string;
  onBack: () => void;
}) {
  const theme = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.spacing.sm,
        paddingBottom: theme.spacing.md,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={backLabel}
        onPress={onBack}
        testID="settings-back"
        style={{
          paddingVertical: theme.spacing.xs,
          paddingHorizontal: theme.spacing.xs,
        }}
      >
        <KitIcon name="chevron-back" size={24} color={theme.color.foreground} />
      </Pressable>
      <Text
        style={{
          ...typeStyle('section'),
          color: theme.color.foreground,
          flex: 1,
          textAlign: 'center',
          // The chevron sits on the leading side, so the title centres
          // against it rather than against the screen edge.
          paddingEnd: 28,
        }}
      >
        {title}
      </Text>
    </View>
  );
}
