import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { useRestyle } from '../restyle';
import { Text } from '../text';

/**
 * The outlined social button (issue 150 stage 2, spec §FORM "Social"): 52pt,
 * the sheet's own fill, a 1pt neutral border, radius 16, a 20pt brand mark and
 * a 15/500 label, two of them side by side with equal weight.
 *
 * The mark is a **slot**, not baked in. The spec asks for the official Google
 * and Apple logos and those are licensed artwork with exact path data; drawing
 * an approximation from memory is the one thing a brand mark may never be. So
 * the button owns the geometry, the states and the label, and the screen passes
 * the real mark in - the same shape `PrimaryButton` uses for its icon.
 *
 * iOS's native Apple button (`expo-apple-authentication`) is a screen-level
 * choice, because it is a different control with its own layout, not a variant
 * of this one.
 */
export function SocialButton({
  label,
  logo,
  onPress,
  disabled = false,
  testID,
}: {
  label: string;
  logo: ReactNode;
  onPress: () => void;
  disabled?: boolean;
  testID?: string;
}): ReactNode {
  const { palette, radius, size, type, spacing } = useRestyle();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => ({
        flex: 1,
        height: size.social,
        borderRadius: radius.control,
        borderWidth: 1,
        borderColor: palette.fieldBorder,
        backgroundColor: palette.sheet,
        opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: spacing.gap,
      })}
    >
      <View style={{ width: size.leadingIcon, height: size.leadingIcon, alignItems: 'center', justifyContent: 'center' }}>
        {logo}
      </View>
      <Text style={{ ...type.label, fontSize: 15, color: palette.text }}>{label}</Text>
    </Pressable>
  );
}
