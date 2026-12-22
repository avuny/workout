import type { Theme } from '../../../components/ui/tokens';
import { ACTIVE_TINT, INACTIVE_TINT } from './tabs';

/**
 * The tab navigator's own paint (issue 153).
 *
 * A navigator with no `sceneStyle` keeps the platform's light surface while the
 * text inside follows the theme, so a dark capture showed themed text on a
 * white screen. The capture gate caught it at `a27b615f`: the dark frame was
 * only 15.9 luminance below the light one where the gate needs 40, on both
 * segments in both locales. The scenes and the bar are painted from the theme
 * here, which is the same source the screens inside them read.
 *
 * The tints are the mockups' two greys in light mode, kept exactly as they were
 * approved. On dark they cannot be used: #111827 on the dark background is
 * almost invisible, so dark takes the theme's own foreground and muted
 * foreground roles instead.
 */
export function tabsScreenOptions(theme: Theme) {
  const dark = theme.scheme === 'dark';
  return {
    tabBarActiveTintColor: dark ? theme.color.foreground : ACTIVE_TINT,
    tabBarInactiveTintColor: dark ? theme.color.mutedForeground : INACTIVE_TINT,
    sceneStyle: { backgroundColor: theme.color.background },
    tabBarStyle: {
      backgroundColor: theme.color.background,
      borderTopColor: theme.color.border,
    },
    // No navigator header (#65): every tab screen renders its own title,
    // so the header printed the screen's name a second time above it.
    // The layout pads the scene by the top safe-area inset instead, so
    // hiding the header does not slide content under the status bar.
    headerShown: false,
  };
}
