import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { spacing } from './tokens';

/**
 * The top padding a full-bleed screen needs so its first line of text clears
 * the status bar.
 *
 * The class layer's `p-6` is a fixed 24 and cannot know the device inset, so a
 * screen that paints its own background takes the real inset from here and
 * passes it as the `style` prop, which uniwind merges after the className. This
 * exists because the captures showed "Verify your email" and "Create account"
 * sitting under the clock on a 1080x2400 device: correct spacing, no inset.
 */
export function useTopInsetPadding(): { paddingTop: number } {
  const insets = useSafeAreaInsets();
  return { paddingTop: insets.top + spacing.xl };
}

/**
 * The bottom padding a full-bleed screen needs so its last control clears
 * the system navigation bar.
 *
 * The mirror of the top inset above, for screens whose actions anchor to
 * the bottom: the fixed `p-6` cannot know the nav-bar inset, and the
 * onboarding captures showed the bottom-anchored Skip link clipped by the
 * navigation bar - correct spacing, no inset.
 */
export function useBottomInsetPadding(): { paddingBottom: number } {
  const insets = useSafeAreaInsets();
  return { paddingBottom: insets.bottom + spacing.xl };
}
