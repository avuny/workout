import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useAppFonts } from './fonts';

/**
 * Holds the first render until Inter is registered (issue 150). The spec's
 * rule is that the app never renders in the system face, and a screen that
 * paints once in the wrong font and then reflows is worse than a beat of the
 * page colour: it is the one flash nobody can unsee.
 *
 * The placeholder is the theme's own background, so what the user sees while
 * it waits is the screen's colour rather than a white flash in dark mode.
 * #250: flex-1 / bg-background on the class layer — the values the token
 * style object carried.
 */
export function FontGate({ children }: { children: ReactNode }): ReactNode {
  const { ready } = useAppFonts();
  if (!ready) {
    return (
      <View testID="font-gate" className="flex-1 bg-background" />
    );
  }
  return <>{children}</>;
}
