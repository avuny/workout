/**
 * The restyle token set as one hook (issue 150, stage 2).
 *
 * `global.css` holds the colours (generated into `tokens.ts` as
 * `restylePalette`, #249); this resolves them for the scheme the
 * ThemeProvider settled on, so a restyle component reads `useRestyle()` and
 * cannot pick the wrong palette or hardcode a hex. The scheme comes from the
 * provider rather than being asked of the device here, because a capture or a
 * test pins the scheme and two answers would be one too many.
 */
import { useResolvedScheme } from './theme';
import {
  restylePalette,
  restyleRadius,
  restyleSize,
  restyleSpacing,
  restyleType,
} from './tokens';

export function useRestyle() {
  const scheme = useResolvedScheme();
  return {
    scheme,
    palette: restylePalette[scheme],
    radius: restyleRadius,
    spacing: restyleSpacing,
    type: restyleType,
    size: restyleSize,
  };
}
