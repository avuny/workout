import { describe, expect, it } from 'vitest';

import {
  restylePalette,
  restyleRadius,
  restyleSize,
  restyleSpacing,
  restyleType,
} from './tokens';

/**
 * The restyle token set is pinned to the spec's own numbers (issue 150,
 * `docs/modules/design-system/auth-restyle.md`). A token that drifts here is a
 * screen that drifts in four PRs' time with nobody able to say when it moved,
 * so the values are asserted rather than trusted.
 */
describe('auth restyle tokens', () => {
  it('carries the spec colours, light and dark', () => {
    expect(restylePalette.light.hero).toBe('#111411');
    expect(restylePalette.light.sheet).toBe('#FFFFFF');
    expect(restylePalette.light.accentFrom).toBe('#A3E635'); // lime-400
    expect(restylePalette.light.accentTo).toBe('#84CC16'); // lime-500
    expect(restylePalette.light.link).toBe('#365314'); // lime-900 olive
    expect(restylePalette.dark.sheet).toBe('#171717'); // neutral-900
    expect(restylePalette.dark.field).toBe('#262626'); // neutral-800
    // The accent is the one colour the spec says does not change in dark.
    expect(restylePalette.dark.accentFrom).toBe(restylePalette.light.accentFrom);
    expect(restylePalette.dark.accentTo).toBe(restylePalette.light.accentTo);
  });

  it('carries the spec radii, spacing and control sizes', () => {
    expect(restyleRadius).toEqual({ sheet: 32, control: 16, logo: 14, pill: 999 });
    expect(restyleSpacing).toEqual({ unit: 4, gap: 8, field: 20, screen: 24 });
    expect(restyleSize.input).toBe(52);
    expect(restyleSize.button).toBe(54);
    expect(restyleSize.social).toBe(52);
    expect(restyleSize.leadingIcon).toBe(20);
    expect(restyleSize.touchTarget).toBeGreaterThanOrEqual(48);
    expect(restyleSize.heroRatio).toBeCloseTo(0.28);
  });

  it('carries the spec type scale', () => {
    expect(restyleType.title.fontSize).toBeGreaterThanOrEqual(32);
    expect(restyleType.title.fontSize).toBeLessThanOrEqual(36);
    expect(restyleType.title.fontWeight).toBe('700');
    expect(restyleType.subtitle.fontSize).toBe(16);
    expect(restyleType.label.fontSize).toBe(14);
    expect(restyleType.label.fontWeight).toBe('600');
    expect(restyleType.input.fontSize).toBe(16);
    expect(restyleType.button.fontWeight).toBe('600');
    expect(restyleType.caption.fontSize).toBe(13);
  });

  it('leaves every existing token exactly where it was', () => {
    // Stage 1 changes nothing visual. If someone "tidies" the old palette into
    // the new one here, the screens repaint in a PR that promised they would not.
    return import('./tokens').then((m) => {
      expect(m.lightPalette.background).toBe('#FAFAF8');
      expect(m.lightPalette.primary).toBe('#85CC16');
      expect(m.radius.md).toBe(12);
      expect(m.type.title).toBe(17);
    });
  });
});
