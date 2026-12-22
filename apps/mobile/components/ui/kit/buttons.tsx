import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { Text } from '../text';
import { useTheme } from '../theme';
import { typeStyle } from '../type-scale';

type Common = {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  testID?: string;
  /** §11: where a brand is named, its mark is drawn. A slot, so the kit
   *  imports no icon font and buttons without one render as before. */
  leadingIcon?: ReactNode;
};

/**
 * The four buttons of spec §6, one component each so a screen cannot invent a
 * fifth. Primary and ghost are 48pt tall; outline is 40pt. All four are pills,
 * which is how Khaled's mockups draw them — spec §6 says radius 16 for the
 * primary and the mockup wins, noted on #65. Destructive is the tinted surface
 * with red text, never a solid red fill.
 *
 * Every one carries the same three states — pressed, disabled, loading — and
 * `accessibilityState` says so, which is what makes the state assertable in a
 * render test instead of only visible on a device.
 */
function Label({ title, loading, tone, leadingIcon }: { title: string; loading?: boolean; tone: string; leadingIcon?: ReactNode }) {
  return (
    <View className="flex-row items-center justify-center gap-2">
      {loading ? <ActivityIndicator size="small" color={tone} /> : (leadingIcon ?? null)}
      <Text style={{ ...typeStyle('button'), color: tone }}>{title}</Text>
    </View>
  );
}

export function PrimaryButton({ title, onPress, disabled = false, loading = false, testID, leadingIcon }: Common) {
  const theme = useTheme();
  const inert = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: inert, busy: loading }}
      disabled={inert}
      onPress={inert ? undefined : onPress}
      testID={testID}
      // #250: shell on the class layer — h-12 the 48pt height, rounded-pill
      // radius.pill, px-4 spacing.lg 16, bg-muted inert / bg-primary live.
      // Pressed fill, shadow and scale stay in the style function: press
      // state, and the shadow the spec asks for under a filled action.
      className={`h-12 items-center justify-center rounded-pill px-4 ${inert ? 'bg-muted' : 'bg-primary'}`}
      style={({ pressed }) => ({
        ...(pressed && !inert ? { backgroundColor: theme.color.primaryHover } : {}),
        // Gentle depth, not a hard cast shadow (spec section 11, point 3): a
        // 12% shadow over 8pt of blur under a filled action reads as the button
        // sitting on the sheet, and it is invisible in dark, which is correct -
        // a primary action must not depend on it to be seen.
        // brandInk rather than a black literal: the parity gate bans raw
        // colours, and in dark this is a near-black that makes the shadow
        // invisible, which is the intended behaviour.
        //
        // Not on an inert button. The first capture pass showed the disabled
        // "Send Reset Code" raised off the sheet by the same shadow as a live
        // action, which reads as pressable when it is not - depth is a promise
        // that the thing can be pressed.
        ...(inert
          ? {}
          : {
              shadowColor: theme.color.brandInk,
              shadowOffset: { width: 0, height: 2 },
              shadowOpacity: 0.12,
              shadowRadius: 8,
              elevation: 2,
            }),
        transform: [{ scale: pressed && !inert ? 0.98 : 1 }],
      })}
    >
      <Label
        title={title}
        loading={loading}
        tone={inert ? theme.color.subtleForeground : theme.color.primaryForeground}
        leadingIcon={leadingIcon}
      />
    </Pressable>
  );
}

export function GhostButton({ title, onPress, disabled = false, loading = false, testID, leadingIcon }: Common) {
  const theme = useTheme();
  const inert = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: inert, busy: loading }}
      disabled={inert}
      onPress={inert ? undefined : onPress}
      testID={testID}
      // #250: h-12/rounded-pill/px-4 as Primary, bg-muted at rest; pressed
      // fill and inert opacity stay press/disabled state in the style fn.
      className="h-12 items-center justify-center rounded-pill bg-muted px-4"
      style={({ pressed }) => ({
        ...(pressed && !inert ? { backgroundColor: theme.color.border } : {}),
        opacity: inert ? 0.6 : 1,
      })}
    >
      <Label title={title} loading={loading} tone={theme.color.foreground} leadingIcon={leadingIcon} />
    </Pressable>
  );
}

export function OutlineButton({
  title,
  onPress,
  disabled = false,
  loading = false,
  testID,
  leadingIcon,
  height = 40,
}: Common & { height?: number }) {
  const theme = useTheme();
  const inert = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: inert, busy: loading }}
      disabled={inert}
      onPress={inert ? undefined : onPress}
      testID={testID}
      // #250: rounded-pill/px-4 as Primary, border the hairline in
      // border-primary-border, bg-transparent at rest. Height is a caller
      // prop (40 default), so it stays a style object; pressed fill and
      // inert opacity stay state in the style function.
      className="items-center justify-center rounded-pill border border-primary-border bg-transparent px-4"
      style={({ pressed }) => ({
        height,
        ...(pressed && !inert ? { backgroundColor: theme.color.primaryTint } : {}),
        opacity: inert ? 0.6 : 1,
      })}
    >
      <Label title={title} loading={loading} tone={theme.color.primaryText} leadingIcon={leadingIcon} />
    </Pressable>
  );
}

export function DestructiveButton({ title, onPress, disabled = false, loading = false, testID, leadingIcon }: Common) {
  const theme = useTheme();
  const inert = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: inert, busy: loading }}
      disabled={inert}
      onPress={inert ? undefined : onPress}
      testID={testID}
      // #250: h-12/rounded-pill/px-4 as Primary, bg-destructive-tint with
      // the hairline border-destructive-border; pressed/inert opacity
      // stays state in the style function.
      className="h-12 items-center justify-center rounded-pill border border-destructive-border bg-destructive-tint px-4"
      style={({ pressed }) => ({
        opacity: pressed || inert ? 0.8 : 1,
      })}
    >
      <Label title={title} loading={loading} tone={theme.color.destructive} leadingIcon={leadingIcon} />
    </Pressable>
  );
}
