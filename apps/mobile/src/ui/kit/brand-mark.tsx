import { Image, View } from 'react-native';

import mark from '../../../assets/brand-mark.png';

import { useTheme } from '../theme';

/**
 * The app's brand mark, in the hero lockup and on the splash.
 *
 * The asset is cut from Khaled's splash mockup (`/downloads/image-1960246a.jpg`,
 * the mark at 245,512 to 368,635), masked to the rounded square so it composites
 * on the dark hero band as well as on the light splash. It is a 123x123 raster,
 * which is enough for the 28-96pt places it appears at today and is the largest
 * clean instance in the supplied mockups; a vector from Khaled would replace it
 * without touching a screen, because every screen composes this component.
 */
export function BrandMark({ size = 28 }: { size?: number }) {
  const theme = useTheme();
  return (
    <View
      accessibilityRole="image"
      accessibilityLabel="Avuny Workout"
      style={{ width: size, height: size, borderRadius: Math.round(size * 0.28), backgroundColor: theme.color.brandInk }}
    >
      <Image
        source={mark}
        style={{ width: size, height: size }}
        resizeMode="contain"
        accessibilityIgnoresInvertColors
      />
    </View>
  );
}
