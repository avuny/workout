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

/** Semantic colours. Every surface a screen can paint comes from here. */
export interface Palette {
  background: string;
  surface: string;
  surfaceMuted: string;
  border: string;
  text: string;
  textMuted: string;
  primary: string;
  primaryForeground: string;
  danger: string;
  dangerSurface: string;
  success: string;
  focusRing: string;
  /** Modal and sheet backdrop. Same name in both palettes, different weight. */
  scrim: string;
}

export const lightPalette: Palette = {
  background: '#FFFFFF',
  surface: '#F9FAFB',
  surfaceMuted: '#F3F4F6',
  border: '#E5E7EB',
  text: '#111827',
  textMuted: '#6B7280',
  primary: '#2563EB',
  primaryForeground: '#FFFFFF',
  danger: '#DC2626',
  dangerSurface: '#FEF2F2',
  success: '#059669',
  focusRing: '#93C5FD',
  scrim: 'rgba(0, 0, 0, 0.4)',
};

export const darkPalette: Palette = {
  background: '#0B0F19',
  surface: '#111827',
  surfaceMuted: '#1F2937',
  border: '#1F2937',
  text: '#F9FAFB',
  textMuted: '#9CA3AF',
  primary: '#3B82F6',
  primaryForeground: '#0B0F19',
  danger: '#F87171',
  dangerSurface: '#3F1D1D',
  success: '#34D399',
  focusRing: '#1D4ED8',
  scrim: 'rgba(0, 0, 0, 0.6)',
};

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
 * Backwards-compatible flat colour export. The auth screens were built
 * against `color.text` and `color.muted`; keep both names pointing at
 * the light palette so nothing breaks while screens migrate to
 * `useTheme()`.
 */
export const color = {
  text: lightPalette.text,
  muted: lightPalette.textMuted,
} as const;

export const themes = { light: lightTheme, dark: darkTheme } as const;
