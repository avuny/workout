/**
 * The spec's type scale (§3), as roles rather than sizes.
 *
 * `tokens.ts` keeps the original five-step scale (`caption`/`body`/`title`/
 * `heading`/`display`) because the screens that have not been redesigned still
 * read it, and changing those values under them would restyle screens nobody
 * has reviewed yet. This module is the scale new work uses: the spec's roles,
 * sizes, weights, line heights and tracking, with the 800 weight the headings
 * depend on. The two coexist until the last screen migrates, and the role names
 * here are the ones a reviewer can check against the spec.
 */
import type { TextStyle } from 'react-native';

export const weights = {
  regular: '400',
  semibold: '600',
  bold: '700',
  extrabold: '800',
} as const;

export type TypeRole =
  | 'display'
  | 'onboardingTitle'
  | 'title'
  | 'cardTitle'
  | 'section'
  | 'rowTitle'
  | 'body'
  | 'meta'
  | 'label'
  | 'button'
  | 'chip'
  | 'tab'
  | 'statValue'
  | 'otpDigit'
  | 'statLabel'
  | 'link';

/** size, weight, line height, tracking (spec §3). */
export const typeScale: Record<
  TypeRole,
  { size: number; weight: (typeof weights)[keyof typeof weights]; lineHeight: number; tracking: number }
> = {
  display: { size: 34, weight: weights.extrabold, lineHeight: 40, tracking: -0.5 },
  onboardingTitle: { size: 28, weight: weights.extrabold, lineHeight: 34, tracking: -0.3 },
  title: { size: 26, weight: weights.extrabold, lineHeight: 32, tracking: -0.3 },
  cardTitle: { size: 20, weight: weights.bold, lineHeight: 26, tracking: -0.2 },
  section: { size: 17, weight: weights.bold, lineHeight: 22, tracking: 0 },
  rowTitle: { size: 17, weight: weights.bold, lineHeight: 22, tracking: 0 },
  body: { size: 15, weight: weights.regular, lineHeight: 22, tracking: 0 },
  meta: { size: 13, weight: weights.regular, lineHeight: 18, tracking: 0 },
  label: { size: 14, weight: weights.semibold, lineHeight: 18, tracking: 0 },
  button: { size: 17, weight: weights.bold, lineHeight: 22, tracking: 0 },
  chip: { size: 13, weight: weights.semibold, lineHeight: 16, tracking: 0 },
  tab: { size: 11, weight: weights.semibold, lineHeight: 14, tracking: 0.1 },
  statValue: { size: 20, weight: weights.extrabold, lineHeight: 24, tracking: -0.2 },
  // The OTP digit is the one role the spec gives outside the table (§6, OTP
  // field: "digit at 24/700 centered"); its line height is the only value the
  // spec does not name, so it is 30 to sit centred in the 56pt box.
  otpDigit: { size: 24, weight: weights.bold, lineHeight: 30, tracking: 0 },
  statLabel: { size: 13, weight: weights.regular, lineHeight: 18, tracking: 0 },
  link: { size: 15, weight: weights.semibold, lineHeight: 22, tracking: 0 },
};

/** A React Native text style for a role, so a component never types a size. */
export function typeStyle(role: TypeRole): TextStyle {
  const { size, weight, lineHeight, tracking } = typeScale[role];
  return { fontSize: size, fontWeight: weight, lineHeight, letterSpacing: tracking };
}
