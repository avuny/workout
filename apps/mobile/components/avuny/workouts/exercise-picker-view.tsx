import { FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Text } from '../../ui/text';
import { useTheme } from '../../ui/theme';
import type { Exercise } from '../../../src/features/workouts/types';
import type { ExercisePickerCopy } from '@avuny/workout-contracts';

export type { ExercisePickerCopy };

export interface ExercisePickerViewProps {
  copy: ExercisePickerCopy;
  exercises: readonly Exercise[];
  query: string;
  loading: boolean;
  error: string | null;
  onQueryChange: (query: string) => void;
  onSelect: (exercise: Exercise) => void;
  onClose: () => void;
}

function label(value: string): string {
  const words = value.replace(/-/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/**
 * Pure exercise picker view: copy and data arrive as props, selection
 * leaves through a callback. The container owns the local exercise
 * rows; this view reads and fetches nothing.
 */
export function ExercisePickerView(props: ExercisePickerViewProps) {
  // The input's own text colour comes from the theme, like every other
  // colour on this screen: a TextInput with no colour paints platform black
  // whatever the scheme (issue 178).
  const theme = useTheme();
  const { copy } = props;
  const query = props.query.trim().toLowerCase();
  const visible = props.exercises.filter(
    (exercise) =>
      exercise.deletedAt === null &&
      (query === '' || exercise.name.toLowerCase().includes(query)),
  );
  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>{copy.title}</Text>
        <Pressable
          accessibilityRole="button"
          onPress={props.onClose}
          testID="picker-close"
        >
          <Text>{copy.close}</Text>
        </Pressable>
      </View>
      <TextInput
        style={{ color: theme.color.foreground }}
        placeholderTextColor={theme.color.subtleForeground}
        accessibilityLabel={copy.searchPlaceholder}
        testID="picker-search"
        autoCapitalize="none"
        onChangeText={props.onQueryChange}
        placeholder={copy.searchPlaceholder}
        value={props.query}
      />
      {props.loading ? <Text>{copy.loading}</Text> : null}
      {props.error ? (
        <Text accessibilityRole="alert">{props.error}</Text>
      ) : null}
      {!props.loading && !props.error && visible.length === 0 ? (
        <Text>{copy.empty}</Text>
      ) : null}
      {/* Same rule as the session screen: a tap that follows typing must land
          on the control, not be eaten by the keyboard closing (#240). */}
      <FlatList
        data={visible}
        keyboardShouldPersistTaps="handled"
        keyExtractor={(exercise) => exercise.id}
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            onPress={() => props.onSelect(item)}
            style={styles.item}
          >
            <Text style={styles.itemTitle}>
              {item.name}
              {item.isCustom ? ` (${copy.custom})` : ''}
            </Text>
            <Text>
              {label(item.equipment)} · {label(item.primaryMuscle)} ·{' '}
              {label(item.exerciseType)}
            </Text>
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, gap: 12, padding: 16 },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  title: { fontSize: 24, fontWeight: '700' },
  item: { gap: 4, paddingVertical: 12 },
  itemTitle: { fontSize: 17, fontWeight: '600' },
});
