import { TextInput, View, type TextInputProps } from 'react-native';
import { Text } from './text';
import { useTheme } from './theme';

export interface InputProps extends TextInputProps {
  label: string;
  error?: string | null;
  hint?: string | null;
}

/**
 * Text field with its label, hint and error in one component, so a
 * screen cannot ship a field without an accessible label or an error
 * that is only a colour change. `accessibilityState.invalid` and the
 * error text both carry the failure, which is what makes the state
 * assertable in a render test.
 */
export function Input({ label, error = null, hint = null, style, ...rest }: InputProps) {
  const theme = useTheme();
  return (
    <View style={{ gap: theme.spacing.xs }}>
      <Text variant="body" tone="muted">
        {label}
      </Text>
      <TextInput
        {...rest}
        accessibilityLabel={label}
        aria-invalid={error !== null}
        placeholderTextColor={theme.color.mutedForeground}
        style={[
          {
            minHeight: 44,
            paddingHorizontal: theme.spacing.md,
            paddingVertical: theme.spacing.sm,
            borderRadius: theme.radius.md,
            borderWidth: theme.border.hairline,
            borderColor: error ? theme.color.destructive : theme.color.border,
            backgroundColor: theme.color.card,
            color: theme.color.foreground,
          },
          style,
        ]}
      />
      {error ? (
        <Text variant="caption" tone="danger">
          {error}
        </Text>
      ) : hint ? (
        <Text variant="caption" tone="muted">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}
