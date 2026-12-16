import { useState } from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';

import { Text } from '../text';
import { useTheme } from '../theme';
import { typeStyle } from '../type-scale';

/**
 * The spec's input (§6, and the mockups): label 14/600 above the field with an
 * 8pt gap, 44pt field, radius 12, `--input` fill, 1px `--input-border` at rest,
 * `--ring` when focused, `--destructive` when in error. A helper line sits under
 * it and can turn into a passed rule — the green "Minimum 8 characters" with a
 * check in the Sign Up mockup.
 */
export function TextField({
  label,
  helper,
  helperState = 'idle',
  error = null,
  required = false,
  testID,
  ...rest
}: TextInputProps & {
  label: string;
  helper?: string;
  helperState?: 'idle' | 'passed' | 'failed';
  error?: string | null;
  required?: boolean;
  testID?: string;
}) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);
  const helperColour =
    helperState === 'passed'
      ? theme.color.primaryText
      : helperState === 'failed'
        ? theme.color.destructive
        : theme.color.mutedForeground;
  return (
    <View style={{ gap: 8 }} testID={testID}>
      <Text style={{ ...typeStyle('label'), color: theme.color.foreground }}>
        {label}
        {required ? ' *' : ''}
      </Text>
      <TextInput
        {...rest}
        accessibilityLabel={label}
        onFocus={(event) => {
          setFocused(true);
          rest.onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          rest.onBlur?.(event);
        }}
        placeholderTextColor={theme.color.subtleForeground}
        style={{
          height: 44,
          borderRadius: theme.radius.md,
          paddingHorizontal: 16,
          backgroundColor: theme.color.input,
          borderWidth: error ? 1.5 : theme.border.hairline,
          borderColor: error ? theme.color.destructive : focused ? theme.color.ring : theme.color.inputBorder,
          color: theme.color.foreground,
          ...typeStyle('body'),
        }}
      />
      {error ? (
        <Text style={{ ...typeStyle('meta'), color: theme.color.destructive }}>{error}</Text>
      ) : helper ? (
        <Text style={{ ...typeStyle('meta'), color: helperColour }}>
          {helperState === 'passed' ? '✓ ' : ''}
          {helper}
        </Text>
      ) : null}
    </View>
  );
}

