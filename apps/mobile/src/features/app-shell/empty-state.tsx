import { StyleSheet, Text, View } from 'react-native';

import { useTranslation } from '../../i18n/use-translation';
import {
  emptyStates,
  type EmptyStateCopy,
  type EmptyStateKey,
} from './empty-state-copy';

export { EMPTY_STATES } from './empty-state-copy';
export type { EmptyStateCopy } from './empty-state-copy';

/** Container: catalogue copy in the app-wide locale (#131). */
export function CatalogueEmptyState({ state }: { state: EmptyStateKey }) {
  const t = useTranslation();
  return <EmptyState copy={emptyStates(t)[state]} />;
}

export function EmptyState({ copy }: { copy: EmptyStateCopy }) {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>{copy.title}</Text>
      <Text style={styles.body}>{copy.body}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 8,
  },
  title: { fontSize: 17, fontWeight: '600' },
  body: { fontSize: 14, textAlign: 'center', opacity: 0.7 },
});
