import { StyleSheet, View } from 'react-native';

import { Text } from '../../../components/ui/text';
import { useTheme } from '../../../components/ui/theme';

/**
 * UI only: the app-shell empty state for a tab with nothing to show
 * yet (#25). Takes already-translated copy; the container that builds
 * it is `MeasureEmptyState`. Text goes through the themed `Text` from
 * `components/ui` — the react-native `Text` it used before paints platform
 * black in both schemes, the same defect class as the exercises ar
 * (dark) gate failure (#131).
 */
export type EmptyStateCopy = { title: string; body: string };

export function EmptyState({ copy }: { copy: EmptyStateCopy }) {
  const theme = useTheme();
  return (
    <View style={[styles.container, { backgroundColor: theme.color.background }]}>
      <Text variant="title" style={styles.title}>
        {copy.title}
      </Text>
      <Text variant="body" tone="muted" style={styles.body}>
        {copy.body}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 8 },
  title: { fontWeight: '600', textAlign: 'center' },
  body: { textAlign: 'center' },
});
