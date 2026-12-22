import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../ui/text';
import { formatDuration, formatWeight } from '../../../src/features/workouts';
import type { HistoryEntry } from '../../../src/features/history/lib/history';
import type { WeightUnit } from '../../../src/features/workouts';
import type { HistoryListCopy } from '@avuny/workout-contracts';

export interface HistoryListViewProps {
  copy: HistoryListCopy & { weightKg: string; weightLb: string };
  entries: readonly HistoryEntry[];
  loading: boolean;
  error: string | null;
  weightUnit: WeightUnit;
  onSelect: (entry: HistoryEntry) => void;
}

/**
 * Pure history list view: copy and data arrive as props, selection
 * leaves through a callback. Newest first ordering and summaries are
 * derived by the history logic, never stored.
 */
export function HistoryListView(props: HistoryListViewProps) {
  const { copy } = props;
  return (
    <View style={styles.container}>
      <Text style={styles.title}>{copy.title}</Text>
      {props.loading ? <Text>{copy.loading}</Text> : null}
      {props.error ? (
        <Text accessibilityRole="alert">{props.error}</Text>
      ) : null}
      {!props.loading && !props.error && props.entries.length === 0 ? (
        <Text>{copy.empty}</Text>
      ) : null}
      <FlatList
        data={[...props.entries]}
        keyExtractor={(entry) => entry.detail.workout.id}
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            onPress={() => props.onSelect(item)}
            style={styles.item}
          >
            <Text style={styles.itemTitle}>{item.title}</Text>
            <Text>
              {item.detail.workout.startedAt.slice(0, 10)} ·{' '}
              {formatDuration(item.summary.durationSeconds)} ·{' '}
              {item.summary.exerciseCount} {copy.exercises} ·{' '}
              {item.summary.completedSetCount}/{item.summary.totalSetCount}{' '}
              {copy.sets}
              {item.summary.volumeKg > 0
                ? ` · ${copy.volume} ${formatWeight(item.summary.volumeKg, props.weightUnit, copy)}`
                : ''}
            </Text>
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, gap: 12, padding: 16 },
  title: { fontSize: 24, fontWeight: '700' },
  item: { gap: 4, paddingVertical: 12 },
  itemTitle: { fontSize: 17, fontWeight: '600' },
});
