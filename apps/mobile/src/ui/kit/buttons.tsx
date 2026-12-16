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
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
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
      style={({ pressed }) => ({
        height: 48,
        borderRadius: theme.radius.pill,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: theme.spacing.lg,
        backgroundColor: inert
          ? theme.color.muted
          : pressed
            ? theme.color.primaryHover
            : theme.color.primary,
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
      style={({ pressed }) => ({
        height: 48,
        borderRadius: theme.radius.pill,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: theme.spacing.lg,
        backgroundColor: pressed && !inert ? theme.color.border : theme.color.muted,
        opacity: inert ? 0.6 : 1,
      })}
    >
      <Label title={title} loading={loading} tone={theme.color.foreground} leadingIcon={leadingIcon} />
    </Pressable>
  );
}

export function OutlineButton({ title, onPress, disabled = false, loading = false, testID, leadingIcon }: Common) {
  const theme = useTheme();
  const inert = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: inert, busy: loading }}
      disabled={inert}
      onPress={inert ? undefined : onPress}
      testID={testID}
      style={({ pressed }) => ({
        height: 40,
        borderRadius: theme.radius.pill,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: theme.spacing.lg,
        borderWidth: theme.border.hairline,
        borderColor: theme.color.primaryBorder,
        backgroundColor: pressed && !inert ? theme.color.primaryTint : 'transparent',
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
      style={({ pressed }) => ({
        height: 48,
        borderRadius: theme.radius.pill,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: theme.spacing.lg,
        backgroundColor: theme.color.destructiveTint,
        borderWidth: theme.border.hairline,
        borderColor: theme.color.destructiveBorder,
        opacity: pressed || inert ? 0.8 : 1,
      })}
    >
      <Label title={title} loading={loading} tone={theme.color.destructive} leadingIcon={leadingIcon} />
    </Pressable>
  );
}
