import { View } from 'react-native';
import { Text } from './text';

export type BadgeTone = 'neutral' | 'danger' | 'success';

/** Small status pill. Tone decides the pair, never the caller (#250: class layer). */
export function Badge({ label, tone = 'neutral' }: { label: string; tone?: BadgeTone }) {
  const background = tone === 'danger' ? 'bg-destructive-tint' : 'bg-muted';
  const textTone = tone === 'danger' ? 'danger' : tone === 'success' ? 'success' : 'muted';
  return (
    <View className={`self-start rounded-pill px-2 py-1 ${background}`}>
      <Text variant="caption" tone={textTone}>
        {label}
      </Text>
    </View>
  );
}
