import { Text as RNText, type TextProps as RNTextProps } from 'react-native';

export type TextVariant = 'caption' | 'body' | 'title' | 'heading' | 'display';
export type TextTone = 'default' | 'muted' | 'danger' | 'success' | 'primary' | 'onPrimary';

export interface TextProps extends RNTextProps {
  variant?: TextVariant;
  tone?: TextTone;
}

const VARIANT_CLASS: Record<TextVariant, string> = {
  caption: 'text-caption',
  body: 'text-body',
  title: 'text-title',
  heading: 'text-heading',
  display: 'text-display',
};

const TONE_CLASS: Record<TextTone, string> = {
  default: 'text-foreground',
  muted: 'text-muted-foreground',
  danger: 'text-destructive',
  success: 'text-success',
  primary: 'text-primary',
  onPrimary: 'text-primary-foreground',
};

/**
 * Typography primitive (#250: class layer). Size and line height come from
 * the --text-* scale global.css declares (the same five steps the token
 * module carried, pinned by theme-parity), colour from the tone's role, so
 * dark mode is a palette swap rather than a screen change. No `textAlign`
 * is set: the writing direction follows the platform locale, which is what
 * keeps ar right-aligned without a branch. A caller `style` still wins over
 * the classes, as it won over the token object.
 *
 * Caller colour and size classes are stripped, so the variant and tone are
 * the only size and colour source: before the conversion the token style
 * object carried size and colour and overrode a caller's colour class, and
 * the onboarding captures prove it — its body and Skip name
 * `text-muted-foreground` with no tone, yet rendered foreground at baseline
 * `5d771841`. Class order does not restore that precedence (uniwind resolves
 * the conflict by stylesheet order, not token order: the reordered head
 * `aa7213f` moved the same 16,523 onboarding pixels), so the dead classes
 * are removed instead (#250 frame comparison, PR #264). Colour is chosen
 * with `tone`, size with `variant`; caller classes carry the rest
 * (alignment, weight, underline).
 */

// Colour roles and size steps a caller class must not set on Text: the
// token style object overrode both before the conversion, so any such class
// was dead at baseline and keeping it would restyle the screen. Alignment
// (text-center and friends) is not listed and passes through.
const CALLER_COLOUR_OR_SIZE =
  /^text-(foreground|card-foreground|popover-foreground|muted|muted-foreground|subtle-foreground|primary|primary-foreground|primary-tint-foreground|destructive|destructive-foreground|success|success-foreground|warning|warning-foreground|hero-foreground|hero-muted-foreground|sidebar-foreground|restyle-muted|restyle-muted-strong|background|card|popover|border|input|ring|illustration|white|black|transparent|xs|sm|base|lg|xl|[2-9]xl|caption|body|title|heading|display)$/;

function callerClasses(className: string | undefined): string {
  return (className ?? '')
    .split(/\s+/)
    .filter((token) => token !== '' && !CALLER_COLOUR_OR_SIZE.test(token))
    .join(' ');
}

export function Text({ variant = 'body', tone = 'default', className, ...rest }: TextProps) {
  return (
    <RNText
      {...rest}
      className={`${callerClasses(className)} ${VARIANT_CLASS[variant]} ${TONE_CLASS[tone]}`}
    />
  );
}

// #250 remainder baseline marker: comment only, no product code change.
// Captures at this head are the before-set for converting the 14 remaining
// inline-style allowlist files (form, skeleton, 12 ui/kit/*).
