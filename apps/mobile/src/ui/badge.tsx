import { View } from 'react-native';
import { Text } from './text';
import { useTheme } from './theme';

export type BadgeTone = 'neutral' | 'danger' | 'success';

/** Small status pill. Tone decides the pair, never the caller. */
export function Badge({ label, tone = 'neutral' }: { label: string; tone?: BadgeTone }) {
  const theme = useTheme();
  const background =
    tone === 'danger'
      ? theme.color.dangerSurface
      : tone === 'success'
        ? theme.color.surfaceMuted
        : theme.color.surfaceMuted;
  const textTone = tone === 'danger' ? 'danger' : tone === 'success' ? 'success' : 'muted';
  return (
    <View
      style={{
        alignSelf: 'flex-start',
        backgroundColor: background,
        borderRadius: theme.radius.pill,
        paddingHorizontal: theme.spacing.sm,
        paddingVertical: theme.spacing.xs,
      }}
    >
      <Text variant="caption" tone={textTone}>
        {label}
      </Text>
    </View>
  );
}
