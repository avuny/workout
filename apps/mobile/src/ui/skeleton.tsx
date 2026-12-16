import { View } from 'react-native';

/**
 * Loading placeholder. Deliberately static: an animated shimmer is a
 * later slice, and a component that lies about being animated is worse
 * than one that is plainly a block.
 *
 * First primitive on the uniwind class layer (#65): bg-muted / rounded-sm
 * resolve from global.css, whose values the theme-parity test pins to the
 * token module, so the class layer and the JS layer cannot drift.
 */
export function Skeleton({ height = 16, width = '100%' as const }: { height?: number; width?: number | '100%' }) {
  return (
    <View
      accessibilityRole="progressbar"
      className="bg-muted rounded-sm"
      style={{ height, width }}
    />
  );
}
