import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Text } from '../text';
import { useTheme } from '../theme';
import { typeStyle } from '../type-scale';
import { BrandMark } from './brand-mark';

/**
 * The auth hero band (spec §5.3, §7.5-6): a dark band carrying the brand
 * lockup, a display heading and one line of subcopy, with a `--card` sheet
 * overlapping its bottom edge by 32pt and rounded 24 at the top.
 *
 * The gradient is eight stepped bands blended from `--hero` to `--hero-to`
 * rather than `expo-linear-gradient`, because adding a native module to prove
 * a redesign is a bigger change than the band is worth. If the stepped edge
 * shows on a device, the dependency is the fix and the component's shape does
 * not change.
 */
export function HeroBand({
  title,
  subtitle,
  children,
  testID,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  testID?: string;
}) {
  const theme = useTheme();
  const steps = Array.from({ length: 8 }, (_, i) => i / 7);
  return (
    <View className="flex-1 bg-background" testID={testID}>
      {/* The band fades `--hero` into `--hero-to` by stacking bands of the
          hero colour at falling opacity over the hero-to base. Opacity is a
          number, so the component paints a gradient without a colour literal
          and without the raw-colour guard having to make an exception.
          #250: shells on the class layer — h-50 the 200pt band, h-55/w-55
          the 220pt glow, px-5/pb-11/gap-2 the 20/44/8 content geometry;
          step opacity and spec type stay style objects. */}
      <View className="h-50 justify-end overflow-hidden bg-hero-to">
        {steps.map((t, i) => (
          <View key={i} className="flex-1 bg-hero" style={{ opacity: 1 - t }} />
        ))}
        <View className="absolute -top-10 -left-5 h-55 w-55 rounded-full bg-hero-glow" />
        <View className="items-center gap-2 px-5 pb-11">
          <View className="flex-row items-center gap-2">
            <BrandMark size={28} />
            <Text style={{ ...typeStyle('section'), color: theme.color.heroForeground }}>
              Avuny Workout
            </Text>
          </View>
          <Text style={{ ...typeStyle('display'), color: theme.color.heroForeground, textAlign: 'center' }}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={{ ...typeStyle('body'), color: theme.color.heroMutedForeground, textAlign: 'center' }}>
              {subtitle}
            </Text>
          ) : null}
        </View>
      </View>
      <View className="-mt-8 flex-1 gap-4 rounded-t-2xl bg-card px-5 pt-6 pb-8">
        {children}
      </View>
    </View>
  );
}
