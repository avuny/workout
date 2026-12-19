/**
 * Design tokens (#65 slice 1, direction reversed in #249).
 *
 * `global.css` is the authored theme file: colour roles (the light/dark
 * palettes and the auth restyle set), radius and the type scale are declared
 * there once, and `tokens.generated.ts` is generated from it
 * (`scripts/generate-tokens.mjs`) for the surfaces that cannot take a
 * className. This module is the façade the existing screens compile against:
 * it re-exports the generated values under the names they already read, and
 * keeps the scales the CSS layer does not declare (spacing, weight, border,
 * the restyle geometry). A palette change is one edit in `global.css` plus
 * `pnpm theme:generate`; theme-parity.test.ts fails when the generated side
 * drifts from the CSS.
 *
 * The one deliberate value change in #249: `radius.sm` was 8 here and 10px
 * in `global.css`, and nothing read the token value (the class layer's
 * `rounded-sm` is what renders, at 10). The CSS value wins, so `radius.sm`
 * is now 10 and no frame moves.
 */
import {
  colorRoles,
  darkPalette,
  lightPalette,
  lineHeight,
  radius,
  restylePalette,
  type,
} from './tokens.generated';

export {
  colorRoles,
  darkPalette,
  lightPalette,
  lineHeight,
  radius,
  restylePalette,
  type,
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const weight = { regular: '400', semibold: '600', bold: '700' } as const;

export const border = { hairline: 1, thick: 2 } as const;

/** The CSS variable each colour role is declared as in `global.css`. */
export const colorCssVariables = colorRoles.map(
  (role) => `--color-${role.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`,
);

export type Palette = { [K in keyof typeof lightPalette]: string };

export interface Theme {
  scheme: 'light' | 'dark';
  color: Palette;
  spacing: typeof spacing;
  radius: typeof radius;
  type: typeof type;
  weight: typeof weight;
  lineHeight: typeof lineHeight;
  border: typeof border;
}

/**
 * Static themes from the generated palettes, for surfaces outside the
 * provider (tests, navigation options built before mount, the context
 * default). Inside the provider, `theme.tsx` builds the colour object from
 * uniwind's `useCSSVariable` so the runtime value is the CSS value itself;
 * the parity test keeps these two readings identical.
 */
export const lightTheme: Theme = {
  scheme: 'light',
  color: lightPalette,
  spacing,
  radius,
  type,
  weight,
  lineHeight,
  border,
};

export const darkTheme: Theme = {
  scheme: 'dark',
  color: darkPalette,
  spacing,
  radius,
  type,
  weight,
  lineHeight,
  border,
};

/**
 * Backwards-compatible flat colour export for the auth stylesheet, which
 * was built before the theme provider existed. Role names, not appearance:
 * the same two names the palette uses, so a screen that migrates to
 * `useTheme()` keeps the same vocabulary.
 */
export const color = {
  foreground: lightPalette.foreground,
  mutedForeground: lightPalette.mutedForeground,
} as const;

export const themes = { light: lightTheme, dark: darkTheme } as const;

/**
 * Auth restyle geometry (issue 150, spec at
 * `docs/modules/design-system/auth-restyle.md`). The restyle colours moved
 * into `global.css` as `--color-restyle-*` in #249 and arrive here through
 * the generated `restylePalette`; the radii, spacing, type and sizes below
 * are the parts of that set the CSS layer does not declare.
 */
export const restyleRadius = {
  sheet: 32, // the sheet's top corners
  control: 16, // inputs, buttons, social buttons
  logo: 14, // the logo tile
  pill: 999, // the segmented track and its active pill
} as const;

/** One 4/8 spacing scale, plus the two gaps the spec names in points. */
export const restyleSpacing = {
  unit: 4,
  gap: 8,
  field: 20,
  screen: 24,
} as const;

export const restyleType = {
  // The spec allows 32-36 for the title; the reference measures 34 at both
  // 360 and 412dp, so 34 is the value and the range is not a licence to drift.
  title: {
    fontSize: 34,
    lineHeight: 38,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  subtitle: { fontSize: 16, lineHeight: 22, fontWeight: '400' },
  label: { fontSize: 14, lineHeight: 18, fontWeight: '600' },
  input: { fontSize: 16, lineHeight: 20, fontWeight: '400' },
  button: { fontSize: 16, lineHeight: 20, fontWeight: '600' },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: '400' },
} as const;

/** Geometry the spec fixes: control heights and the two icon sizes. */
export const restyleSize = {
  input: 52,
  button: 54,
  social: 52,
  leadingIcon: 20,
  touchTarget: 48,
  heroRatio: 0.28,
} as const;
