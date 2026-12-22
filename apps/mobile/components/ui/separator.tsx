import { View } from 'react-native';

/** Hairline divider that follows the theme's border colour (#250: class layer). */
export function Separator() {
  return <View className="bg-border h-px" />;
}
