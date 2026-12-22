import type { ReactNode } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

import { useRestyle } from '../restyle';
import { Text } from '../text';

/**
 * The auth hero (issue 150 stage 2, spec `auth-restyle.md` §HERO): a near-black
 * band about 28% of the screen, a soft olive radial glow from the top left with
 * no edge anywhere, the brand lockup, the title and one line of subtitle.
 *
 * The glow is a real radial gradient through `react-native-svg`, not a stack of
 * opacity bands: the spec asks for no hard edges and names RadialGradient, and
 * `react-native-svg` is already a dependency, so there is no native module to
 * argue about here.
 *
 * The sheet, the form and the CTA belong to the screen: this component stops at
 * the bottom of the hero so a screen can overlap its own sheet without the
 * header owning that geometry.
 */
export function AuthHeader({
  title,
  subtitle,
  brand = 'Avuny Workout',
  testID,
}: {
  title: string;
  subtitle?: string;
  brand?: string;
  testID?: string;
}): ReactNode {
  const { palette, size, type, radius } = useRestyle();
  const { height } = useWindowDimensions();
  const heroHeight = Math.round(height * size.heroRatio);
  return (
    <View
      testID={testID}
      // #250: shell on the class layer — bg-restyle-hero the hero fill,
      // overflow-hidden; height stays a style object (28% of the screen is
      // caller-sized geometry, no class carries it).
      className="overflow-hidden bg-restyle-hero"
      style={{ height: heroHeight }}
    >
      <Svg
        style={{ position: 'absolute', left: -heroHeight * 0.4, top: -heroHeight * 0.5 }}
        width={heroHeight * 1.6}
        height={heroHeight * 1.6}
        testID="auth-header-glow"
      >
        <Defs>
          <RadialGradient id="glow" cx="50%" cy="50%" r="50%">
            <Stop offset="0%" stopColor={palette.accentTo} stopOpacity={0.5} />
            <Stop offset="100%" stopColor={palette.accentTo} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#glow)" />
      </Svg>
      {/* px-6/pb-6 spacing.screen 24, gap-2 spacing.gap 8. */}
      <View className="flex-1 justify-end gap-2 px-6 pb-6">
        <View className="flex-row items-center gap-2">
          <View
            testID="auth-header-logo-tile"
            // h-7/w-7 the 28pt tile, border the 1pt hero-tile border;
            // radius.logo 14 has no radius class (sm 10, md 12, lg 16), so
            // it stays a style object rather than moving the corner.
            className="h-7 w-7 items-center justify-center border border-restyle-hero-tile-border bg-restyle-hero-tile-fill"
            style={{ borderRadius: radius.logo }}
          >
            <Text style={{ ...type.label, color: palette.accentTo }}>A</Text>
          </View>
          <Text style={{ ...type.subtitle, fontWeight: '600', color: palette.onHero }}>{brand}</Text>
        </View>
        <Text testID="auth-header-title" style={{ ...type.title, color: palette.onHero }}>
          {title}
        </Text>
        {subtitle ? (
          <Text
            testID="auth-header-subtitle"
            style={{ ...type.subtitle, color: palette.onHero, opacity: 0.65 }}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
    </View>
  );
}
