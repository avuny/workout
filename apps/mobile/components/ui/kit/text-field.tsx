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
  const borderClass = error ? 'border-destructive' : focused ? 'border-ring' : 'border-input-border';
  return (
    // The testID names the INPUT, not this box. A driver that taps "the field"
    // taps the centre of whatever carries the id, and the centre of this box is
    // the label: the tap focused nothing, no node with the id could ever report
    // focused="true", and the harness read back an empty field three times on
    // two screens (#271, run 50562302719). The box gets a derived id so a test
    // that needs the geometry can still address it.
    // #250: shell on the class layer — gap-2 the 8pt label gap,
    // justify-center on the field row; label/helper type and colour stay
    // typeStyle objects, as in the earlier kit steps.
    <View className="gap-2" testID={testID ? `${testID}-field` : undefined}>
      <Text style={{ ...typeStyle('label'), color: theme.color.foreground }}>
        {label}
        {required ? ' *' : ''}
      </Text>
      <View className="justify-center">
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
          // #250: h-11 the 44pt height, rounded-md radius.md 12, bg-card,
          // border-destructive / border-ring / border-input-border by
          // state. The logical slot padding (44 with an icon or reveal,
          // 16 without) and the 1.5pt error border width stay style
          // objects: no logical-padding class is in use in this layer
          // yet, and `border` is the 1pt hairline.
          className={`h-11 rounded-md bg-card ${borderClass}`}
          style={{
            paddingHorizontal: 16,
            paddingStart: leadingIcon ? 44 : 16,
            paddingEnd: passwordToggle ? 44 : 16,
            borderWidth: error ? 1.5 : theme.border.hairline,
            color: theme.color.foreground,
            ...typeStyle('body'),
          }}
        />
        {leadingIcon ? (
          <View
            // #250: absolute + centred on the class layer; the logical
            // start offset (14) stays a style object with pointerEvents.
            className="absolute items-center justify-center"
            style={{ start: 14, pointerEvents: 'none' }}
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
            // #250: h-9/w-9 the 36pt target, absolute + centred; the
            // logical end offset (6) stays a style object.
            className="absolute h-9 w-9 items-center justify-center"
            style={{ end: 6 }}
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
