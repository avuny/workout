import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
// Themed Text, not react-native's: RN Text paints platform black in both
// schemes, which is invisible on the dark surface (gate: exercises ar
// (dark) spread 19.2 < 40 at 1a10b302, comment 7827228938).
import { Text } from '../../../ui/text';
import { useTheme } from '../../../ui/theme';
import type { ExerciseListMode, LocalExercise } from '../types';
import {
  enumLabel,
  EQUIPMENT_OPTIONS,
  MUSCLE_OPTIONS,
  type Equipment,
  type Muscle,
} from '../lib/enums';

export interface ExerciseListCopy {
  title: string;
  searchPlaceholder: string;
  alphabetical: string;
  recent: string;
  allEquipment: string;
  allMuscles: string;
  loading: string;
  empty: string;
  custom: string;
  create: string;
  /** Catalogue labels for equipment/muscle/type enum values (#131). */
  enumLabels: Record<string, string>;
}

export interface ExerciseListViewProps {
  copy: ExerciseListCopy;
  exercises: readonly LocalExercise[];
  query: string;
  mode: ExerciseListMode;
  equipment: Equipment | null;
  muscle: Muscle | null;
  loading: boolean;
  error: string | null;
  onQueryChange: (query: string) => void;
  onModeChange: (mode: ExerciseListMode) => void;
  onEquipmentChange: (equipment: Equipment | null) => void;
  onMuscleChange: (muscle: Muscle | null) => void;
  onSelect: (exercise: LocalExercise) => void;
  onCreate: () => void;
}

/**
 * Pure list view (books web pattern): copy and data arrive as props,
 * selection leaves through a callback, routes decide navigation.
 * Reads nothing and fetches nothing; the container owns local data.
 */
export function ExerciseListView(props: ExerciseListViewProps) {
  const theme = useTheme();
  const { copy } = props;
  return (
    <View style={styles.container}>
      <Text style={styles.title}>{copy.title}</Text>
      <Pressable accessibilityRole="button" onPress={props.onCreate}>
        <Text style={styles.selected}>{copy.create}</Text>
      </Pressable>
      <TextInput
        accessibilityLabel={copy.searchPlaceholder}
        autoCapitalize="none"
        onChangeText={props.onQueryChange}
        placeholder={copy.searchPlaceholder}
        placeholderTextColor={theme.color.subtleForeground}
        style={{ color: theme.color.foreground }}
        value={props.query}
      />
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: props.mode === 'alphabetical' }}
          onPress={() => props.onModeChange('alphabetical')}
        >
          <Text
            style={props.mode === 'alphabetical' ? styles.selected : undefined}
          >
            {copy.alphabetical}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: props.mode === 'recent' }}
          onPress={() => props.onModeChange('recent')}
        >
          <Text style={props.mode === 'recent' ? styles.selected : undefined}>
            {copy.recent}
          </Text>
        </Pressable>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={styles.row}>
          <Pressable
            accessibilityRole="button"
            onPress={() => props.onEquipmentChange(null)}
          >
            <Text
              style={props.equipment === null ? styles.selected : undefined}
            >
              {copy.allEquipment}
            </Text>
          </Pressable>
          {EQUIPMENT_OPTIONS.map((option) => (
            <Pressable
              key={option}
              accessibilityRole="button"
              accessibilityState={{ selected: props.equipment === option }}
              onPress={() => props.onEquipmentChange(option)}
            >
              <Text
                style={props.equipment === option ? styles.selected : undefined}
              >
                {copy.enumLabels[option] ?? enumLabel(option)}
              </Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={styles.row}>
          <Pressable
            accessibilityRole="button"
            onPress={() => props.onMuscleChange(null)}
          >
            <Text style={props.muscle === null ? styles.selected : undefined}>
              {copy.allMuscles}
            </Text>
          </Pressable>
          {MUSCLE_OPTIONS.map((option) => (
            <Pressable
              key={option}
              accessibilityRole="button"
              accessibilityState={{ selected: props.muscle === option }}
              onPress={() => props.onMuscleChange(option)}
            >
              <Text
                style={props.muscle === option ? styles.selected : undefined}
              >
                {copy.enumLabels[option] ?? enumLabel(option)}
              </Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>
      {props.loading ? <Text>{copy.loading}</Text> : null}
      {props.error ? (
        <Text accessibilityRole="alert">{props.error}</Text>
      ) : null}
      {!props.loading && !props.error && props.exercises.length === 0 ? (
        <Text>{copy.empty}</Text>
      ) : null}
      <FlatList
        data={[...props.exercises]}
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
              {copy.enumLabels[item.equipment] ?? enumLabel(item.equipment)} ·{' '}
              {copy.enumLabels[item.primaryMuscle] ??
                enumLabel(item.primaryMuscle)}{' '}
              ·{' '}
              {copy.enumLabels[item.exerciseType] ??
                enumLabel(item.exerciseType)}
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
  row: { flexDirection: 'row', gap: 16 },
  selected: { fontWeight: '700', textDecorationLine: 'underline' },
  item: { gap: 4, paddingVertical: 12 },
  itemTitle: { fontSize: 17, fontWeight: '600' },
});
