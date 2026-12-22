import { ActivityIndicator, Pressable, View } from 'react-native';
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

const VARIANT_CLASS: Record<ButtonVariant, string> = {
  primary: 'bg-primary',
  secondary: 'bg-muted border border-border',
  ghost: 'bg-transparent',
};

/**
 * Button primitive (#250: class layer). Minimum 44pt touch target
 * (min-h-11), a visible disabled and loading state (opacity-60 when
 * inert), and one place where each variant's colours are decided:
 * bg-primary / bg-muted with the hairline border / transparent, the
 * roles the token style object carried. rounded-md is radius.md,
 * px-4 is spacing.lg, gap-2 is spacing.sm. The spinner colour is the
 * one surface that cannot take a class, so it still reads the theme.
 * `accessibilityState` carries the disabled flag so the state is
 * assertable in a render test rather than only visible.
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
  const textTone = variant === 'primary' ? 'onPrimary' : 'default';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: inert, busy: loading }}
      disabled={inert}
      onPress={inert ? undefined : onPress}
      testID={testID}
      className={`min-h-11 justify-center rounded-md px-4 ${VARIANT_CLASS[variant]} ${inert ? 'opacity-60' : ''}`}
    >
      <View className="flex-row items-center justify-center gap-2">
        {loading ? (
          <ActivityIndicator
            size="small"
            color={variant === 'primary' ? theme.color.primaryForeground : theme.color.foreground}
          />
        ) : null}
        <Text variant="title" tone={textTone} className="font-semibold">
          {title}
        </Text>
      </View>
    </Pressable>
  );
}
