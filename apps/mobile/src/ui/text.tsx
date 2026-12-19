// #250 baseline marker: comment only, removed by the primitives conversion.
// CI captures at this head are the before-set for frame-for-frame identity.
import { Text as RNText, type TextProps as RNTextProps } from 'react-native';
import { useTheme } from './theme';

export type TextVariant = 'caption' | 'body' | 'title' | 'heading' | 'display';
export type TextTone = 'default' | 'muted' | 'danger' | 'success' | 'primary' | 'onPrimary';

export interface TextProps extends RNTextProps {
  variant?: TextVariant;
  tone?: TextTone;
}

/**
 * Typography primitive. Size, line height and colour all come from the
 * theme, so dark mode is a palette swap rather than a screen change.
 * No `textAlign` is set: the writing direction follows the platform
 * locale, which is what keeps ar right-aligned without a branch.
 */
export function Text({ variant = 'body', tone = 'default', style, ...rest }: TextProps) {
  const theme = useTheme();
  const colour =
    tone === 'muted'
      ? theme.color.mutedForeground
      : tone === 'danger'
        ? theme.color.destructive
        : tone === 'success'
          ? theme.color.success
          : tone === 'primary'
            ? theme.color.primary
            : tone === 'onPrimary'
              ? theme.color.primaryForeground
              : theme.color.foreground;
  return (
    <RNText
      {...rest}
      style={[
        {
          fontSize: theme.type[variant],
          lineHeight: theme.lineHeight[variant],
          color: colour,
        },
        style,
      ]}
    />
  );
}
