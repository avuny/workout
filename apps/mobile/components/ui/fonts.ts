import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import { useFonts } from 'expo-font';

/**
 * Inter, loaded before the first screen renders (issue 150, spec at
 * `docs/modules/design-system/auth-restyle.md`).
 *
 * The weights are the spec's four: 400 body, 500 medium, 600 labels and
 * buttons, 700 titles. They come from `@expo-google-fonts/inter`, which ships
 * the `.ttf` files inside the package, so they are bundled with the app and
 * never fetched at runtime - a font that fails to load is a screen that renders
 * in the system default, which is the one thing the spec says never to do.
 *
 * Stage 1 of the restyle wires the loader and the names; no component reads
 * them yet, which is why the app still renders exactly as it did. Stages 2-4
 * are where a component opts in.
 */
export const fontFamily = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
} as const;

export type AppFontFamily = (typeof fontFamily)[keyof typeof fontFamily];

/**
 * `ready` is true once the fonts are registered, and also true if loading
 * failed: a missing font must not leave the app on a blank screen forever.
 * The failure is logged once, naming the family, so it shows up in the capture
 * run's logcat instead of hiding behind a screen that looks merely wrong.
 */
export function useAppFonts(): { ready: boolean; error: Error | null } {
  const [loaded, error] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });
  if (error) {
    console.warn(`fonts: Inter failed to load, screens fall back to the system face (${error.message})`);
  }
  return { ready: loaded || Boolean(error), error: error ?? null };
}
