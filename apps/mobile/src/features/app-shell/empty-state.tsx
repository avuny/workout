import { StyleSheet, Text, View } from 'react-native';
import type { EmptyStateCopy } from './empty-state-copy';

export { EMPTY_STATES } from './empty-state-copy';
export type { EmptyStateCopy } from './empty-state-copy';

export function EmptyState({ copy }: { copy: EmptyStateCopy }) {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>{copy.title}</Text>
      <Text style={styles.body}>{copy.body}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 8 },
  title: { fontSize: 17, fontWeight: '600' },
  body: { fontSize: 14, textAlign: 'center', opacity: 0.7 },
});
