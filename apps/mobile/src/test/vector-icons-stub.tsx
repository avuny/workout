/**
 * Test stub for `@expo/vector-icons`, aliased in `vitest.config.ts` the same way
 * `uniwind` is: the real package pulls a font loader that does not parse under
 * vitest, and every screen that draws a leading icon would fail to import
 * without this. The stub renders the icon name as text so a test can assert
 * that an icon is present and which one, which is the only thing a render test
 * can honestly say about an icon.
 */
import { Text } from 'react-native';

type IconProps = { name?: string; size?: number; color?: string; testID?: string };

function makeIcon(set: string) {
  return function Icon({ name, testID }: IconProps) {
    return <Text testID={testID ?? `icon-${set}-${name ?? 'unknown'}`}>{name ?? ''}</Text>;
  };
}

export const Feather = makeIcon('feather');
export const FontAwesome = makeIcon('fontawesome');
export const Ionicons = makeIcon('ionicons');
export default { Feather, FontAwesome, Ionicons };
