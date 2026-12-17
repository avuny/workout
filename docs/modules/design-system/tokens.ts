/**
 * Avuny Workout - JS token layer
 * Target file in repo: apps/mobile/src/ui/tokens.ts (extends the #73 token module)
 *
 * This file exists for the surfaces className cannot reach: SVG strokes (the
 * rest-timer ring), gradients (the auth hero), ActivityIndicator, native header
 * and status-bar tint. Everything else must use a role utility, not this file.
 *
 * Contract with the theme-parity test (src/ui/theme-parity.test.ts):
 *  - lightPalette and darkPalette expose the SAME names. Adding a colour to one
 *    without the other fails the build.
 *  - The names match global.css one for one, both directions.
 *  - This file is the only place a colour literal may live. A hex, rgb() or a
 *    literal colour name anywhere else under src/ fails the build.
 *
 * Names are the same roles the CSS and the primitives use: foreground,
 * background, card, muted, primary, destructive. Never an appearance.
 *
 * Values: light = sampled from the mockups, except where a value moved to clear
 * contrast (marked CHANGED). Dark = DERIVED, marked. Contrast ratios for every
 * text pair are in the spec, section 2a.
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

export type PaletteName = keyof typeof lightPalette;

/** Spacing rhythm: 4pt base. Every margin and padding is one of these. */
export const space = {
  0: 0,
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  8: 32,
  10: 40,
  12: 48,
} as const;

/** Corner radii, measured off the mockups then rounded to a scale value. */
export const radius = {
  xs: 6,
  sm: 10,
  md: 12, // inputs
  lg: 16, // cards, buttons
  xl: 20, // dialogs
  '2xl': 24, // bottom-sheet top corners
  pill: 999, // chips, small Start buttons
} as const;

/** Type scale by role. Sizes are pt on a 390pt-wide layout. */
export const type = {
  display: { size: 34, weight: '800', lineHeight: 40, tracking: -0.5 },
  title: { size: 26, weight: '800', lineHeight: 32, tracking: -0.3 },
  onboardingTitle: { size: 28, weight: '800', lineHeight: 34, tracking: -0.3 },
  cardTitle: { size: 20, weight: '700', lineHeight: 26, tracking: -0.2 },
  section: { size: 17, weight: '700', lineHeight: 22, tracking: 0 },
  rowTitle: { size: 17, weight: '700', lineHeight: 22, tracking: 0 },
  body: { size: 15, weight: '400', lineHeight: 22, tracking: 0 },
  meta: { size: 13, weight: '400', lineHeight: 18, tracking: 0 },
  label: { size: 14, weight: '600', lineHeight: 18, tracking: 0 },
  button: { size: 17, weight: '700', lineHeight: 22, tracking: 0 },
  chip: { size: 13, weight: '600', lineHeight: 16, tracking: 0 },
  tab: { size: 11, weight: '600', lineHeight: 14, tracking: 0.1 },
  statValue: { size: 20, weight: '800', lineHeight: 24, tracking: -0.2 },
  statLabel: { size: 13, weight: '400', lineHeight: 18, tracking: 0 },
  link: { size: 15, weight: '600', lineHeight: 22, tracking: 0 },
} as const;

/** Fixed component geometry, measured off the mockups. */
export const size = {
  screenPadding: 20, // 30px in the mockup
  cardPadding: 16, // 24px
  controlHeight: 48, // primary button, 65px
  inputHeight: 44, // 58px
  chipHeight: 30, // 40px
  listRowMinHeight: 72, // 98px
  tabBarHeight: 64, // plus safe-area inset
  tabPill: { width: 48, height: 34 }, // pill behind the active tab
  avatar: { sm: 32, md: 40, lg: 56 },
  thumbnail: { sm: 48, lg: 56 },
  heroPhotoRatio: 2.0, // home hero image, measured about 2:1
  detailPhotoHeight: 238, // exercise detail header, measured 238pt
  hitSlop: 8,
} as const;
