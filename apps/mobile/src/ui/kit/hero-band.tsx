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
    <View style={{ flex: 1, backgroundColor: theme.color.background }} testID={testID}>
      <View
        style={{
          height: 200,
          overflow: 'hidden',
          justifyContent: 'flex-end',
          // The band fades `--hero` into `--hero-to` by stacking bands of the
          // hero colour at falling opacity over the hero-to base. Opacity is a
          // number, so the component paints a gradient without a colour literal
          // and without the raw-colour guard having to make an exception.
          backgroundColor: theme.color.heroTo,
        }}
      >
        {steps.map((t, i) => (
          <View key={i} style={{ flex: 1, backgroundColor: theme.color.hero, opacity: 1 - t }} />
        ))}
        <View
          style={{
            position: 'absolute',
            top: -40,
            left: -20,
            width: 220,
            height: 220,
            borderRadius: 110,
            backgroundColor: theme.color.heroGlow,
          }}
        />
        <View style={{ paddingHorizontal: 20, paddingBottom: 44, gap: 8, alignItems: 'center' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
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
      <View
        style={{
          marginTop: -32,
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
          backgroundColor: theme.color.card,
          paddingHorizontal: 20,
          paddingTop: 24,
          paddingBottom: 32,
          gap: 16,
          flex: 1,
        }}
      >
        {children}
      </View>
    </View>
  );
}
