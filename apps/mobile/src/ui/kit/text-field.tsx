import { useState } from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';

import { Text } from '../text';
import { useTheme } from '../theme';
import { typeStyle } from '../type-scale';

/**
 * The spec's input (§6, and the mockups): label 14/600 above the field with an
 * 8pt gap, 44pt field, radius 12, 1px `--input-border` at rest, `--ring` when
 * focused, `--destructive` when in error. A helper line sits under it and can
 * turn into a passed rule — the green "Minimum 8 characters" with a check in
 * the Sign Up mockup.
 *
 * The field is bordered, not filled (2026-12-16). It used to sit on an
 * `--input` fill, and in dark mode that fill is one step off the card behind
 * it, so the field had no edge at all — the thing that made it read as an
 * outline rather than a box was the border, and the fill was doing nothing the
 * card was not already doing. This came out of the react-native-reusables
 * spike (issue 122): their fields are bordered, the edge survives both schemes,
 * and it is the one visual difference in that spike worth keeping.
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
          backgroundColor: theme.color.card,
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

