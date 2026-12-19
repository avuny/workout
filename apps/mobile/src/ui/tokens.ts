/* Issue 243, baseline head: this commit changes this comment and nothing
 * else. The capture set CI takes at this head is the "before" set for
 * the palette consolidation; the same set at the consolidation head
 * must match it frame for frame. */
/**
 * Design tokens (#65 slice 1). Replaces the placeholder set that was
 * copied ad hoc from three screens: same exported names for `spacing`,
 * `type`, `weight` and `color`, so the existing auth styles keep
 * compiling, plus what a real layer needs — a light and a dark
 * palette, radii, a fuller type scale and line heights.
 *
 * Patterns are adapted from the books mobile app (`avuny/avuny-books`
 * `feat/user`, `apps/mobile-app`), not copied: the shape of the token
 * set is theirs, the values are workout's. Anything a screen needs that
 * is not here belongs in a component, not in a literal.
 */

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const radius = { sm: 8, md: 12, lg: 16, pill: 999 } as const;

export const type = { caption: 12, body: 14, title: 17, heading: 24, display: 32 } as const;

export const weight = { regular: '400', semibold: '600', bold: '700' } as const;

export const lineHeight = { caption: 16, body: 20, title: 24, heading: 32, display: 40 } as const;

export const border = { hairline: 1, thick: 2 } as const;

/**
 * Semantic colours, one role per thing a screen can paint. The names are the
 * roles the CSS and the spec use (docs/modules/design-system/theme.css), so a
 * component, a class and a token cannot drift into three vocabularies.
 *
 * Values are the spec's, and where the spec departs from the mockups it says
 * why: a compliant accent text role is darker than the screenshots, because
 * the mockups themselves sit under 4.5:1 there.
 */
export const lightPalette = {
  background: '#FAFAF8',
  foreground: '#151513', // 17.50 on background
  card: '#FFFFFF',
  cardForeground: '#151513', // 18.28 on card
  popover: '#FFFFFF',
  popoverForeground: '#151513',
  muted: '#F1F2ED',
  mutedForeground: '#656762', // 5.48 on background, 5.09 on muted
  subtleForeground: '#72746E', // CHANGED from #8E908A (3.09 failed) - 4.53 on background
  brandInk: '#1C1E1B',
  illustration: '#F8F9F4',
  border: '#E6E6E4',
  borderStrong: '#D5D7D0', // DERIVED
  input: '#F1F2ED',
  inputBorder: '#8E9481', // NEW - 3.00 on background; inputs had no rest edge
  ring: '#69A111', // CHANGED from #85CC16 (1.89) - 3.00 on background
  primary: '#85CC16',
  primaryForeground: '#0B2500', // 8.32 on primary
  primaryHover: '#78BA10', // DERIVED
  primaryText: '#53800E', // NEW - 4.50 on background, 4.71 on card
  primaryTint: '#D5E6B4', // CHANGED (#145) - brand mark #141613 13.70 on it, tile 1.27 on background (was 15.84 / 1.10)
  primaryTintForeground: '#0B2500', // NEW - 12.36 on primary-tint, 14.96 on tint-soft
  primaryTintSoft: '#EEF8DF',
  primaryBorder: '#688A30', // CHANGED (#145, with the tint) - 3.00 on primary-tint
  destructive: '#C42B32', // 4.71 on destructive-tint, 5.37 on background
  destructiveForeground: '#FFFFFF', // DERIVED - no solid red fill exists in the design
  destructiveTint: '#F9E7E6',
  destructiveBorder: '#F0C9C9', // DERIVED
  success: '#85CC16',
  successForeground: '#0B2500', // 14.96 on success-tint
  successTint: '#EEF8DF',
  warning: '#B7791F', // DERIVED
  warningForeground: '#2B1A00', // CHANGED from #FFFFFF - 4.61 on warning
  hero: '#2F3E1D',
  heroTo: '#141613',
  heroForeground: '#FFFFFF', // 11.49 on hero
  heroMutedForeground: 'rgba(255,255,255,0.72)', // 6.83 composited on hero
  heroGlow: 'rgba(133,204,22,0.16)',
  sidebar: '#FFFFFF',
  sidebarForeground: '#151513',
  sidebarPrimary: '#D5E6B4', // mirrors primary-tint
  overlay: 'rgba(18,20,16,0.46)',
  skeleton: '#EEEFEA', // DERIVED
  skeletonSheen: '#F7F8F4', // DERIVED
} as const;

export const darkPalette: Record<keyof typeof lightPalette, string> = {
  background: '#12140F', // DERIVED
  foreground: '#F2F4EE', // DERIVED - 16.73 on background
  card: '#1A1D16', // DERIVED
  cardForeground: '#F2F4EE', // DERIVED - 15.39 on card
  popover: '#20241B', // DERIVED
  popoverForeground: '#F2F4EE', // DERIVED
  muted: '#23271E', // DERIVED
  mutedForeground: '#A2A79B', // DERIVED - 7.54 on background, 6.18 on muted
  subtleForeground: '#808578', // CHANGED from #767B6F (4.27 failed) - 4.89 on background
  brandInk: '#262B21', // DERIVED - lifted so the tile separates from the page
  illustration: '#1E2119', // DERIVED - pairs with a 1px border
  border: '#2C3126', // DERIVED
  borderStrong: '#3C4334', // DERIVED
  input: '#23271E', // DERIVED
  inputBorder: '#5A654E', // NEW - 3.01 on background
  ring: '#9ADE22', // DERIVED - 11.34 on background
  primary: '#9ADE22', // DERIVED - lifted for contrast on #12140F
  primaryForeground: '#0B1500', // DERIVED - 11.45 on primary
  primaryHover: '#A9EA38', // DERIVED
  primaryText: '#9ADE22', // DERIVED - 11.34 on background, 10.43 on card
  primaryTint: '#3D531E', // CHANGED (#145) - brand mark #141613 2.13 on it, tile 2.17 on background (was 1.32 / 1.35)
  primaryTintForeground: '#CFEA9E', // NEW - 6.48 on primary-tint, 11.64 on tint-soft
  primaryTintSoft: '#1E2812', // DERIVED
  primaryBorder: '#7AA63B', // CHANGED (#145, with the tint) - 2.99 on primary-tint
  destructive: '#F2686D', // DERIVED - 5.19 on destructive-tint, 6.16 on background
  destructiveForeground: '#1A0B0C', // DERIVED
  destructiveTint: '#3A1A1C', // DERIVED
  destructiveBorder: '#5A2A2C', // DERIVED
  success: '#9ADE22', // DERIVED
  successForeground: '#CFEA9E', // CHANGED from #0B1500 (1.22 failed) - 11.64 on success-tint
  successTint: '#1E2812', // DERIVED
  warning: '#E0A33C', // DERIVED
  warningForeground: '#1A1204', // DERIVED - 8.37 on warning
  hero: '#1C2613', // DERIVED
  heroTo: '#0C0E09', // DERIVED
  heroForeground: '#F4F6F0', // DERIVED - 14.44 on hero
  heroMutedForeground: 'rgba(244,246,240,0.7)', // DERIVED - 7.77 composited
  heroGlow: 'rgba(154,222,34,0.14)', // DERIVED
  sidebar: '#16190F', // DERIVED
  sidebarForeground: '#F2F4EE', // DERIVED
  sidebarPrimary: '#3D531E', // mirrors primary-tint
  overlay: 'rgba(0,0,0,0.62)', // DERIVED
  skeleton: '#23271E', // DERIVED
  skeletonSheen: '#2B3025', // DERIVED
};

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
 * Auth restyle tokens (issue 150, spec at
 * `docs/modules/design-system/auth-restyle.md`, reference image beside it).
 *
 * These are a second, named set rather than edits to the roles above, and that
 * is deliberate: stage 1 of the restyle changes nothing visual, so every value
 * the screens paint today has to stay exactly where it is. A component opts
 * into this set when its own stage lands, and until then nothing reads it.
 *
 * Where the spec gives a range, the value here is the one the reference image
 * measures at both target widths, and the comment says so.
 */
export const restylePalette = {
  light: {
    hero: '#111411', // near-black, the spec's hero
    sheet: '#FFFFFF',
    field: '#FAFAFA', // neutral-50
    fieldBorder: '#E5E5E5', // neutral-200
    text: '#0A0A0A', // neutral-950
    muted: '#737373', // neutral-500
    mutedStrong: '#525252', // neutral-600
    accentFrom: '#A3E635', // lime-400, the CTA gradient start
    accentTo: '#84CC16', // lime-500, the CTA gradient end
    link: '#365314', // lime-900, the olive text link
    error: '#EF4444', // red-500
    // Roles the hero and the pill need so no component carries a literal:
    // white type on the hero is the sheet colour by definition, the logo tile
    // is a 6% white fill inside a 12% white border, and a shadow is black.
    onHero: '#FFFFFF',
    heroTileFill: 'rgba(255,255,255,0.06)',
    heroTileBorder: 'rgba(255,255,255,0.12)',
    shadow: '#000000',
  },
  dark: {
    hero: '#111411',
    sheet: '#171717', // neutral-900
    field: '#262626', // neutral-800
    fieldBorder: '#404040', // neutral-700, derived: neutral-200's step in dark
    text: '#FAFAFA', // neutral-50
    muted: '#A3A3A3', // neutral-400, derived: 500 on a dark sheet reads under 4.5:1
    mutedStrong: '#D4D4D4', // neutral-300, derived
    accentFrom: '#A3E635', // accent unchanged in dark, per the spec
    accentTo: '#84CC16',
    link: '#BEF264', // lime-300, derived: lime-900 is invisible on a dark sheet
    error: '#F87171', // red-400, derived: red-500 sits under 4.5:1 on neutral-900
    onHero: '#FFFFFF',
    heroTileFill: 'rgba(255,255,255,0.06)',
    heroTileBorder: 'rgba(255,255,255,0.12)',
    shadow: '#000000',
  },
} as const;

export const restyleRadius = {
  sheet: 32, // the sheet's top corners
  control: 16, // inputs, buttons, social buttons
  logo: 14, // the logo tile
  pill: 999, // the segmented track and its active pill
} as const;

/** One 4/8 spacing scale, plus the two gaps the spec names in points. */
export const restyleSpacing = { unit: 4, gap: 8, field: 20, screen: 24 } as const;

export const restyleType = {
  // The spec allows 32-36 for the title; the reference measures 34 at both
  // 360 and 412dp, so 34 is the value and the range is not a licence to drift.
  title: { fontSize: 34, lineHeight: 38, fontWeight: '700', letterSpacing: -0.5 },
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
