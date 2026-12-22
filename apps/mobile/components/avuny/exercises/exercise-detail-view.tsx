import { Image, Pressable, StyleSheet, View } from 'react-native';
// Themed Text, not react-native's (platform black in both schemes; see
// exercise-list-view.tsx and comment 7827228938).
import { Text } from '../../ui/text';
import type { LocalExercise } from '../../../src/features/exercises/types';
import { enumLabel } from '../../../src/features/exercises/lib/enums';

export interface ExerciseDetailCopy {
  back: string;
  equipment: string;
  primaryMuscle: string;
  secondaryMuscles: string;
  type: string;
  noImage: string;
  custom: string;
  /** Catalogue labels for equipment/muscle/type enum values (#131). */
  enumLabels: Record<string, string>;
}

export interface ExerciseDetailViewProps {
  copy: ExerciseDetailCopy;
  exercise: LocalExercise;
  /** Cached local file URI, or null for the offline placeholder. */
  imageUri: string | null;
  onBack: () => void;
}

/** Pure detail view: image or placeholder, never a network wait. */
export function ExerciseDetailView({
  copy,
  exercise,
  imageUri,
  onBack,
}: ExerciseDetailViewProps) {
  return (
    <View style={styles.container}>
      <Pressable accessibilityRole="button" onPress={onBack}>
        <Text>{copy.back}</Text>
      </Pressable>
      <Text style={styles.title}>
        {exercise.name}
        {exercise.isCustom ? ` (${copy.custom})` : ''}
      </Text>
      {imageUri ? (
        <Image
          accessibilityLabel={exercise.name}
          resizeMode="contain"
          source={{ uri: imageUri }}
          style={styles.image}
        />
      ) : (
        <View style={styles.placeholder}>
          <Text>{copy.noImage}</Text>
        </View>
      )}
      <Text>
        {copy.equipment}:{' '}
        {copy.enumLabels[exercise.equipment] ?? enumLabel(exercise.equipment)}
      </Text>
      <Text>
        {copy.primaryMuscle}:{' '}
        {copy.enumLabels[exercise.primaryMuscle] ??
          enumLabel(exercise.primaryMuscle)}
      </Text>
      {exercise.secondaryMuscles.length > 0 ? (
        <Text>
          {copy.secondaryMuscles}:{' '}
          {exercise.secondaryMuscles
            .map((muscle) => copy.enumLabels[muscle] ?? enumLabel(muscle))
            .join(', ')}
        </Text>
      ) : null}
      <Text>
        {copy.type}:{' '}
        {copy.enumLabels[exercise.exerciseType] ??
          enumLabel(exercise.exerciseType)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, gap: 12, padding: 16 },
  title: { fontSize: 24, fontWeight: '700' },
  image: { height: 240, width: '100%' },
  placeholder: {
    alignItems: 'center',
    height: 240,
    justifyContent: 'center',
    width: '100%',
  },
});
