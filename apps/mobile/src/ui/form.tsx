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
 *
 * #250: static styling on the class layer — gap-1 is spacing.xs; the text
 * area is px-3 (spacing.md) / py-2 (spacing.sm), rounded-md, the hairline
 * border in border-destructive on error and border-border otherwise,
 * bg-card, text-foreground — the values the token style object carried.
 * Only the caller-sized minHeight (and textAlignVertical, which has no
 * verified class mapping here) stays a style object: minHeight is a
 * dynamic dimension and bracketed arbitrary values are banned (spec
 * section 11), so this file stays on the inline-style ratchet allowlist
 * for that one value. The placeholder colour cannot take a class, so it
 * still reads the theme.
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
  return (
    <View className="gap-1">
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
  className,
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
        className={`rounded-md border bg-card px-3 py-2 text-foreground ${error ? 'border-destructive' : 'border-border'} ${className ?? ''}`}
        style={{ minHeight: 44 * minLines, textAlignVertical: 'top' }}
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
