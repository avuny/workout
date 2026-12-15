import { View } from 'react-native';
import { useTheme } from './theme';

/**
 * Loading placeholder. Deliberately static: an animated shimmer is a
 * later slice, and a component that lies about being animated is worse
 * than one that is plainly a block.
 */
export function Skeleton({ height = 16, width = '100%' as const }: { height?: number; width?: number | '100%' }) {
  const theme = useTheme();
  return (
    <View
      accessibilityRole="progressbar"
      style={{ height, width, backgroundColor: theme.color.surfaceMuted, borderRadius: theme.radius.sm }}
    />
  );
}
