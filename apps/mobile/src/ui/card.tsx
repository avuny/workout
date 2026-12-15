import { View, type ViewProps } from 'react-native';
import { useTheme } from './theme';

/** Surface container: one radius, one border, one background. */
export function Card({ style, ...rest }: ViewProps) {
  const theme = useTheme();
  return (
    <View
      {...rest}
      style={[
        {
          backgroundColor: theme.color.surface,
          borderRadius: theme.radius.lg,
          borderWidth: theme.border.hairline,
          borderColor: theme.color.border,
          padding: theme.spacing.lg,
          gap: theme.spacing.sm,
        },
        style,
      ]}
    />
  );
}
