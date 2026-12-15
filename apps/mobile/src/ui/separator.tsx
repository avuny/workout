import { View } from 'react-native';
import { useTheme } from './theme';

/** Hairline divider that follows the theme's border colour. */
export function Separator() {
  const theme = useTheme();
  return (
    <View
      style={{ height: theme.border.hairline, backgroundColor: theme.color.border }}
    />
  );
}
