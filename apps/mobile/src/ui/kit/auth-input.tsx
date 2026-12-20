import { useState, type ReactNode } from 'react';
import { Pressable, TextInput, View, type TextInputProps } from 'react-native';

import { useRestyle } from '../restyle';
import { Text } from '../text';
import { KitIcon } from './icon';

/**
 * The restyled auth input (issue 150 stage 2, spec §FORM "Inputs"): 52pt tall,
 * a neutral-50 fill, a 1pt neutral-200 border, radius 16, a 20pt leading icon,
 * a muted placeholder. Focus is a lime border with a soft lime ring, error is a
 * red border plus a 13pt message with its icon, disabled is 50% opacity.
 *
 * The password reveal lives here rather than in the screen, the way `TextField`
 * does it: a screen that has to remember to re-mask is a screen that will
 * forget. The glyphs come from the kit's own icon component, so this file does
 * not import an icon font directly.
 *
 * `autoComplete`, `textContentType`, `keyboardType`, `returnKeyType` and the
 * rest are the caller's, passed straight through: they are about the keyboard
 * and the password manager, and a component that guessed them would break
 * autofill in ways no test here would catch.
 */
export function AuthInput({
  icon,
  showPasswordLabel,
  hidePasswordLabel,
  error = null,
  disabled = false,
  secure = false,
  testID,
  onFocus,
  onBlur,
  ...rest
}: TextInputProps & {
  icon?: ReactNode;
  showPasswordLabel: string;
  hidePasswordLabel: string;
  error?: string | null;
  disabled?: boolean;
  secure?: boolean;
}): ReactNode {
  const { palette, size, type, scheme } = useRestyle();
  const [focused, setFocused] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const borderClass = error
    ? 'border-restyle-error'
    : focused
      ? 'border-restyle-accent-to'
      : 'border-restyle-field-border';
  return (
    <View>
      <View
        // #250: shell on the class layer — h-13 size.input 52, rounded-lg
        // radius.control 16, border the 1pt state border, px-5 the
        // spacing.screen-4 20, gap-2 spacing.gap 8. Disabled opacity and
        // the focus ring stay style objects: press/focus state, and the
        // soft lime ring the spec asks for on focus, kept to shadow
        // properties so a focused state cannot repaint the field's fill.
        className={`h-13 flex-row items-center gap-2 rounded-lg border bg-restyle-field px-5 ${borderClass}`}
        style={{
          opacity: disabled ? 0.5 : 1,
          shadowColor: focused && !error ? palette.accentTo : 'transparent',
          shadowOpacity: focused && !error ? 0.35 : 0,
          shadowRadius: 8,
          shadowOffset: { width: 0, height: 0 },
        }}
      >
        {icon ? (
          <View className="h-5 w-5 items-center justify-center">{icon}</View>
        ) : null}
        <TextInput
          {...rest}
          testID={testID}
          editable={!disabled}
          secureTextEntry={secure && !revealed}
          // As TextField: the keyboard follows the resolved scheme where
          // the platform lets the app say so (issue 175).
          keyboardAppearance={scheme}
          placeholderTextColor={palette.muted}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          className="flex-1"
          style={{ ...type.input, color: palette.text }}
        />
        {secure ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={revealed ? hidePasswordLabel : showPasswordLabel}
            hitSlop={12}
            onPress={() => setRevealed((value) => !value)}
            testID={testID ? `${testID}-reveal` : undefined}
            className="h-12 w-5 items-center justify-center"
          >
            <KitIcon
              name={revealed ? 'eye-off-outline' : 'eye-outline'}
              size={size.leadingIcon}
              color={palette.muted}
            />
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <View className="mt-2 flex-row items-center gap-1">
          <KitIcon name="alert-circle-outline" size={14} color={palette.error} />
          <Text testID={testID ? `${testID}-error` : undefined} style={{ ...type.caption, color: palette.error }}>
            {error}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
