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
 */
export function Text({ variant = 'body', tone = 'default', className, ...rest }: TextProps) {
  return (
    <RNText
      {...rest}
      className={`${VARIANT_CLASS[variant]} ${TONE_CLASS[tone]} ${className ?? ''}`}
    />
  );
}
