import { Image, View } from 'react-native';

import mark from '../../../assets/brand-mark.png';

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
  return (
    <View
      accessibilityRole="image"
      accessibilityLabel="Avuny Workout"
      className="bg-brand-ink"
      // Caller-sized geometry (size and its 0.28 radius) has no class form;
      // it stays a style object under the dynamic-dimension ruling requested
      // in #250 step 6. The colour is the class layer's brand-ink role.
      style={{ width: size, height: size, borderRadius: Math.round(size * 0.28) }}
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
