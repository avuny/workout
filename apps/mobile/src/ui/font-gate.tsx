import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useAppFonts } from './fonts';
import { useTheme } from './theme';

/**
 * Holds the first render until Inter is registered (issue 150). The spec's
 * rule is that the app never renders in the system face, and a screen that
 * paints once in the wrong font and then reflows is worse than a beat of the
 * page colour: it is the one flash nobody can unsee.
 *
 * The placeholder is the theme's own background, so what the user sees while
 * it waits is the screen's colour rather than a white flash in dark mode.
 */
export function FontGate({ children }: { children: ReactNode }): ReactNode {
  const theme = useTheme();
  const { ready } = useAppFonts();
  if (!ready) {
    return (
      <View
        testID="font-gate"
        style={{ flex: 1, backgroundColor: theme.color.background }}
      />
    );
  }
  return <>{children}</>;
}
