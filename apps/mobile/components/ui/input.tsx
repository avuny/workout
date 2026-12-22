import { TextInput, View, type TextInputProps } from 'react-native';
import { Text } from './text';
import { useTheme } from './theme';

export interface InputProps extends TextInputProps {
  label: string;
  error?: string | null;
  hint?: string | null;
}

/**
 * Text field with its label, hint and error in one component (#250:
 * class layer), so a screen cannot ship a field without an accessible
 * label or an error that is only a colour change. gap-1 is spacing.xs;
 * the field is min-h-11 with px-3 (spacing.md) / py-2 (spacing.sm),
 * rounded-md, the hairline border in border-destructive when there is
 * an error and border-border otherwise, bg-card and text-foreground —
 * the values the token style object carried. A caller `className` is
 * appended and a caller `style` still wins over the classes, as it won
 * over the token object. The placeholder colour cannot take a class,
 * so it still reads the theme. `accessibilityState.invalid` and the
 * error text both carry the failure, which is what makes the state
 * assertable in a render test.
 */
export function Input({ label, error = null, hint = null, style, className, ...rest }: InputProps) {
  const theme = useTheme();
  return (
    <View className="gap-1">
      <Text variant="body" tone="muted">
        {label}
      </Text>
      <TextInput
        {...rest}
        accessibilityLabel={label}
        aria-invalid={error !== null}
        placeholderTextColor={theme.color.mutedForeground}
        className={`min-h-11 rounded-md border bg-card px-3 py-2 text-foreground ${error ? 'border-destructive' : 'border-border'} ${className ?? ''}`}
        style={style}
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
