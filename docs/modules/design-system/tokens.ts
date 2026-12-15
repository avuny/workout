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
 * Values: light = sampled from Khaled's mockups. dark = DERIVED, marked.
 */

export const lightPalette = {
  background: '#FAFAF8',
  foreground: '#151513',
  card: '#FFFFFF',
  cardForeground: '#151513',
  popover: '#FFFFFF',
  popoverForeground: '#151513',
  muted: '#F1F2ED',
  mutedForeground: '#656762',
  subtleForeground: '#8E908A', // DERIVED
  border: '#E6E6E4',
  borderStrong: '#D5D7D0', // DERIVED
  input: '#F1F2ED',
  ring: '#85CC16',
  primary: '#85CC16',
  primaryForeground: '#0B2500',
  primaryHover: '#78BA10', // DERIVED
  primaryTint: '#E9F3D8',
  primaryTintSoft: '#EEF8DF',
  primaryBorder: '#A8C96E',
  destructive: '#C42B32',
  destructiveForeground: '#FFFFFF', // DERIVED - no solid red fill exists in the design
  destructiveTint: '#F9E7E6',
  destructiveBorder: '#F0C9C9', // DERIVED
  success: '#85CC16',
  successForeground: '#0B2500',
  successTint: '#EEF8DF',
  warning: '#B7791F', // DERIVED
  warningForeground: '#FFFFFF', // DERIVED
  hero: '#2F3E1D',
  heroTo: '#141613',
  heroForeground: '#FFFFFF',
  heroMutedForeground: 'rgba(255,255,255,0.72)',
  heroGlow: 'rgba(133,204,22,0.16)',
  sidebar: '#FFFFFF',
  sidebarForeground: '#151513',
  sidebarPrimary: '#E9F3D8',
  overlay: 'rgba(18,20,16,0.46)',
  skeleton: '#EEEFEA', // DERIVED
  skeletonSheen: '#F7F8F4', // DERIVED
} as const;

export const darkPalette: Record<keyof typeof lightPalette, string> = {
  background: '#12140F', // DERIVED
  foreground: '#F2F4EE', // DERIVED
  card: '#1A1D16', // DERIVED
  cardForeground: '#F2F4EE', // DERIVED
  popover: '#20241B', // DERIVED
  popoverForeground: '#F2F4EE', // DERIVED
  muted: '#23271E', // DERIVED
  mutedForeground: '#A2A79B', // DERIVED
  subtleForeground: '#767B6F', // DERIVED
  border: '#2C3126', // DERIVED
  borderStrong: '#3C4334', // DERIVED
  input: '#23271E', // DERIVED
  ring: '#9ADE22', // DERIVED
  primary: '#9ADE22', // DERIVED - lifted for contrast on #12140F
  primaryForeground: '#0B1500', // DERIVED
  primaryHover: '#A9EA38', // DERIVED
  primaryTint: '#253112', // DERIVED
  primaryTintSoft: '#1E2812', // DERIVED
  primaryBorder: '#4E6B24', // DERIVED
  destructive: '#F2686D', // DERIVED
  destructiveForeground: '#1A0B0C', // DERIVED
  destructiveTint: '#3A1A1C', // DERIVED
  destructiveBorder: '#5A2A2C', // DERIVED
  success: '#9ADE22', // DERIVED
  successForeground: '#0B1500', // DERIVED
  successTint: '#1E2812', // DERIVED
  warning: '#E0A33C', // DERIVED
  warningForeground: '#1A1204', // DERIVED
  hero: '#1C2613', // DERIVED
  heroTo: '#0C0E09', // DERIVED
  heroForeground: '#F4F6F0', // DERIVED
  heroMutedForeground: 'rgba(244,246,240,0.7)', // DERIVED
  heroGlow: 'rgba(154,222,34,0.14)', // DERIVED
  sidebar: '#16190F', // DERIVED
  sidebarForeground: '#F2F4EE', // DERIVED
  sidebarPrimary: '#253112', // DERIVED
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
  hitSlop: 8,
} as const;
