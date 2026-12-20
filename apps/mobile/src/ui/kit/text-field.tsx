import { useState, type ReactNode } from 'react';
import { Pressable, View, type TextInputProps } from 'react-native';

import { StoreField } from '../store-field';
import { Text } from '../text';
import { useResolvedScheme, useTheme } from '../theme';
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
 *
 * §11 (2026-12-16): a field is a field — a real leading icon, placeholder
 * text that says what goes in it, and a password reveal wherever there is a
 * password. The glyphs are slots the screen fills (the kit does not import
 * an icon font, so screens that pass nothing render exactly as before);
 * the reveal state lives here so a screen cannot forget to re-mask.
 */
export function TextField({
  label,
  helper,
  helperState = 'idle',
  error = null,
  required = false,
  leadingIcon,
  passwordToggle,
  testID,
  ...rest
}: TextInputProps & {
  label: string;
  helper?: string;
  helperState?: 'idle' | 'passed' | 'failed';
  error?: string | null;
  required?: boolean;
  leadingIcon?: ReactNode;
  passwordToggle?: {
    showIcon: ReactNode;
    hideIcon: ReactNode;
    showLabel: string;
    hideLabel: string;
  };
  testID?: string;
}) {
  const theme = useTheme();
  const scheme = useResolvedScheme();
  const [focused, setFocused] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const helperColour =
    helperState === 'passed'
      ? theme.color.primaryText
      : helperState === 'failed'
        ? theme.color.destructive
        : theme.color.mutedForeground;
  return (
    // The testID names the INPUT, not this box. A driver that taps "the field"
    // taps the centre of whatever carries the id, and the centre of this box is
    // the label: the tap focused nothing, no node with the id could ever report
    // focused="true", and the harness read back an empty field three times on
    // two screens (#271, run 50562302719). The box gets a derived id so a test
    // that needs the geometry can still address it.
    <View style={{ gap: 8 }} testID={testID ? `${testID}-field` : undefined}>
      <Text style={{ ...typeStyle('label'), color: theme.color.foreground }}>
        {label}
        {required ? ' *' : ''}
      </Text>
      <View style={{ justifyContent: 'center' }}>
        <StoreField
          {...rest}
          testID={testID}
          accessibilityLabel={label}
          secureTextEntry={rest.secureTextEntry && !revealed}
          onFocus={(event) => {
            setFocused(true);
            rest.onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            rest.onBlur?.(event);
          }}
          // The keyboard is a surface too (issue 175): left to the platform it
          // can stay light over a dark screen. iOS reads this; Android's IME
          // follows the system, so there it is a no-op rather than a claim.
          keyboardAppearance={scheme}
          placeholderTextColor={theme.color.subtleForeground}
          style={{
            height: 44,
            borderRadius: theme.radius.md,
            paddingHorizontal: 16,
            paddingStart: leadingIcon ? 44 : 16,
            paddingEnd: passwordToggle ? 44 : 16,
            backgroundColor: theme.color.card,
            borderWidth: error ? 1.5 : theme.border.hairline,
            borderColor: error
              ? theme.color.destructive
              : focused
                ? theme.color.ring
                : theme.color.inputBorder,
            color: theme.color.foreground,
            ...typeStyle('body'),
          }}
        />
        {leadingIcon ? (
          <View
            style={{
              position: 'absolute',
              start: 14,
              alignItems: 'center',
              justifyContent: 'center',
              pointerEvents: 'none',
            }}
          >
            {leadingIcon}
          </View>
        ) : null}
        {passwordToggle ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              revealed ? passwordToggle.hideLabel : passwordToggle.showLabel
            }
            accessibilityState={{ selected: revealed }}
            onPress={() => setRevealed((current) => !current)}
            testID={testID ? `${testID}-reveal` : undefined}
            style={{
              position: 'absolute',
              end: 6,
              width: 36,
              height: 36,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {revealed ? passwordToggle.hideIcon : passwordToggle.showIcon}
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <Text style={{ ...typeStyle('meta'), color: theme.color.destructive }}>
          {error}
        </Text>
      ) : helper ? (
        <Text style={{ ...typeStyle('meta'), color: helperColour }}>
          {helperState === 'passed' ? `✓ ${helper}` : helper}
        </Text>
      ) : null}
    </View>
  );
}
