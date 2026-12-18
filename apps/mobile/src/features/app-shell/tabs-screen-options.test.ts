import { describe, expect, it } from 'vitest';
import { darkTheme, lightTheme } from '../../ui/tokens';
import { ACTIVE_TINT, INACTIVE_TINT } from './tabs';
import { tabsScreenOptions } from './tabs-screen-options';

/**
 * The capture gate is the real proof here - it measures the frames - but this
 * pins the decision it measures: the scene and the bar paint from the theme, so
 * the surface follows the device scheme and not just the text (issue 153).
 */
describe('the tab navigator follows the scheme', () => {
  it('paints the scene from the theme background in both schemes', () => {
    expect(tabsScreenOptions(lightTheme).sceneStyle).toEqual({
      backgroundColor: lightTheme.color.background,
    });
    expect(tabsScreenOptions(darkTheme).sceneStyle).toEqual({
      backgroundColor: darkTheme.color.background,
    });
    // The two are different colours, or nothing below the text would change.
    expect(lightTheme.color.background).not.toBe(darkTheme.color.background);
  });

  it('paints the bar from the theme too, so the frame is one surface', () => {
    const light = tabsScreenOptions(lightTheme);
    const dark = tabsScreenOptions(darkTheme);
    expect(light.tabBarStyle.backgroundColor).toBe(lightTheme.color.background);
    expect(dark.tabBarStyle.backgroundColor).toBe(darkTheme.color.background);
    expect(dark.tabBarStyle.borderTopColor).toBe(darkTheme.color.border);
  });

  it('paints the header from the theme, so no light band sits above a dark scene', () => {
    expect(tabsScreenOptions(darkTheme).headerStyle).toEqual({
      backgroundColor: darkTheme.color.background,
    });
    expect(tabsScreenOptions(darkTheme).headerTintColor).toBe(
      darkTheme.color.foreground,
    );
    expect(tabsScreenOptions(lightTheme).headerStyle).toEqual({
      backgroundColor: lightTheme.color.background,
    });
  });

  it('keeps the approved light tints and does not carry them into dark', () => {
    const light = tabsScreenOptions(lightTheme);
    expect(light.tabBarActiveTintColor).toBe(ACTIVE_TINT);
    expect(light.tabBarInactiveTintColor).toBe(INACTIVE_TINT);
    const dark = tabsScreenOptions(darkTheme);
    // #111827 on the dark background is unreadable, so dark takes the roles.
    expect(dark.tabBarActiveTintColor).toBe(darkTheme.color.foreground);
    expect(dark.tabBarInactiveTintColor).toBe(darkTheme.color.mutedForeground);
    expect(dark.tabBarActiveTintColor).not.toBe(ACTIVE_TINT);
  });
});
