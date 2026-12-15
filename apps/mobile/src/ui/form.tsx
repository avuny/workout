import type { ReactNode } from 'react';
import { TextInput, View } from 'react-native';
import { Button, type ButtonProps } from './button';
import { Input, type InputProps } from './input';
import { Text } from './text';
import { useTheme } from './theme';

/**
 * Form kit (#65 slice 2), adapted from the books `components/avuny/form`
 * patterns: a field wrapper that owns the label, hint and error slot so
 * a screen cannot render an unlabelled control or an error that is only
 * a colour, plus the text area and the submit button that belongs with
 * them.
 */
export function FormField({
  label,
  error = null,
  hint = null,
  children,
}: {
  label: string;
  error?: string | null;
  hint?: string | null;
  children: ReactNode;
}) {
  const theme = useTheme();
  return (
    <View style={{ gap: theme.spacing.xs }}>
      <Text variant="body" tone="muted">
        {label}
      </Text>
      {children}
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

export function FormInput(props: InputProps) {
  return <Input {...props} />;
}

export function FormTextArea({
  label,
  error = null,
  hint = null,
  minLines = 4,
  ...rest
}: InputProps & { minLines?: number }) {
  const theme = useTheme();
  return (
    <FormField label={label} error={error} hint={hint}>
      <TextInput
        {...rest}
        multiline
        accessibilityLabel={label}
        aria-invalid={error !== null}
        placeholderTextColor={theme.color.mutedForeground}
        style={{
          minHeight: 44 * minLines,
          paddingHorizontal: theme.spacing.md,
          paddingVertical: theme.spacing.sm,
          borderRadius: theme.radius.md,
          borderWidth: theme.border.hairline,
          borderColor: error ? theme.color.destructive : theme.color.border,
          backgroundColor: theme.color.card,
          color: theme.color.foreground,
          textAlignVertical: 'top',
        }}
      />
    </FormField>
  );
}

export function FormError({ message }: { message: string }) {
  return (
    <Text variant="caption" tone="danger" accessibilityRole="alert">
      {message}
    </Text>
  );
}

/** Submit button: busy while submitting, inert when it cannot submit. */
export function SubmitButton(props: ButtonProps) {
  return <Button {...props} />;
}
