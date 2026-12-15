import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { Text } from './text';
import { useTheme } from './theme';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost';

export interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  testID?: string;
}

/**
 * Button primitive. Minimum 44pt touch target, a visible disabled and
 * loading state, and one place where each variant's colours are
 * decided. `accessibilityState` carries the disabled flag so the
 * state is assertable in a render test rather than only visible.
 */
export function Button({
  title,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  testID,
}: ButtonProps) {
  const theme = useTheme();
  const inert = disabled || loading;
  const background =
    variant === 'primary'
      ? theme.color.primary
      : variant === 'secondary'
        ? theme.color.surfaceMuted
        : 'transparent';
  const textTone = variant === 'primary' ? 'onPrimary' : 'default';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: inert, busy: loading }}
      disabled={inert}
      onPress={inert ? undefined : onPress}
      testID={testID}
      style={[
        styles.base,
        {
          backgroundColor: background,
          borderRadius: theme.radius.md,
          paddingHorizontal: theme.spacing.lg,
          borderWidth: variant === 'secondary' ? theme.border.hairline : 0,
          borderColor: theme.color.border,
          opacity: inert ? 0.6 : 1,
        },
      ]}
    >
      <View style={styles.row}>
        {loading ? (
          <ActivityIndicator
            size="small"
            color={variant === 'primary' ? theme.color.primaryForeground : theme.color.text}
          />
        ) : null}
        <Text variant="title" tone={textTone} style={styles.label}>
          {title}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { minHeight: 44, justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  label: { fontWeight: '600' },
});
