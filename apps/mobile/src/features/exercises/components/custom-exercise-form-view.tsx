import { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
// Themed Text, not react-native's (platform black in both schemes; see
// exercise-list-view.tsx and comment 7827228938).
import { Text } from '../../../ui/text';
import { useTheme } from '../../../ui/theme';
import {
  validateCustomExercise,
  type CustomExerciseInput,
} from '../lib/custom-exercise';
import {
  enumLabel,
  EQUIPMENT_OPTIONS,
  EXERCISE_TYPE_OPTIONS,
  MUSCLE_OPTIONS,
} from '../lib/enums';

export interface CustomExerciseFormCopy {
  title: string;
  namePlaceholder: string;
  equipment: string;
  primaryMuscle: string;
  secondaryMuscles: string;
  type: string;
  save: string;
  cancel: string;
  /** Catalogue labels for equipment/muscle/type enum values (#131). */
  enumLabels: Record<string, string>;
}

/**
 * Pure create form (#12): required name/equipment/primary muscle/type
 * from the contract enums, optional secondary muscles. Save stays
 * disabled until the form validates; the container persists locally.
 * Photo is optional in the spec and arrives with R2 image storage;
 * until then assetUrl stays null.
 */
export function CustomExerciseFormView({
  copy,
  error,
  onSave,
  onCancel,
}: {
  copy: CustomExerciseFormCopy;
  /** Container refusal (e.g. entitlement limit); form stays open. */
  error?: string | null;
  onSave: (input: CustomExerciseInput) => void;
  onCancel: () => void;
}) {
  const theme = useTheme();
  const [input, setInput] = useState<CustomExerciseInput>({
    name: '',
    equipment: null,
    primaryMuscle: null,
    secondaryMuscles: [],
    exerciseType: null,
  });
  const valid = validateCustomExercise(input).length === 0;

  function chips<T extends string>(
    label: string,
    options: readonly T[],
    selected: (option: T) => boolean,
    onPress: (option: T) => void,
  ) {
    return (
      <View style={styles.section}>
        <Text style={styles.label}>{label}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={styles.row}>
            {options.map((option) => (
              <Pressable
                key={option}
                accessibilityRole="button"
                accessibilityState={{ selected: selected(option) }}
                onPress={() => onPress(option)}
              >
                <Text style={selected(option) ? styles.selected : undefined}>
                  {copy.enumLabels[option] ?? enumLabel(option)}
                </Text>
              </Pressable>
            ))}
          </View>
        </ScrollView>
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>{copy.title}</Text>
      {error ? <Text>{error}</Text> : null}
      <TextInput
        accessibilityLabel={copy.namePlaceholder}
        onChangeText={(name) => setInput((current) => ({ ...current, name }))}
        placeholder={copy.namePlaceholder}
        placeholderTextColor={theme.color.subtleForeground}
        style={{ color: theme.color.foreground }}
        value={input.name}
      />
      {chips(
        copy.equipment,
        EQUIPMENT_OPTIONS,
        (o) => input.equipment === o,
        (equipment) => setInput((current) => ({ ...current, equipment })),
      )}
      {chips(
        copy.primaryMuscle,
        MUSCLE_OPTIONS,
        (o) => input.primaryMuscle === o,
        (primaryMuscle) =>
          setInput((current) => ({ ...current, primaryMuscle })),
      )}
      {chips(
        copy.secondaryMuscles,
        MUSCLE_OPTIONS,
        (o) => input.secondaryMuscles.includes(o),
        (muscle) =>
          setInput((current) => ({
            ...current,
            secondaryMuscles: current.secondaryMuscles.includes(muscle)
              ? current.secondaryMuscles.filter((m) => m !== muscle)
              : [...current.secondaryMuscles, muscle],
          })),
      )}
      {chips(
        copy.type,
        EXERCISE_TYPE_OPTIONS,
        (o) => input.exerciseType === o,
        (exerciseType) => setInput((current) => ({ ...current, exerciseType })),
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: !valid }}
        disabled={!valid}
        onPress={() => onSave(input)}
      >
        <Text style={valid ? styles.selected : styles.disabled}>
          {copy.save}
        </Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={onCancel}>
        <Text>{copy.cancel}</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { gap: 16, padding: 16 },
  title: { fontSize: 24, fontWeight: '700' },
  section: { gap: 8 },
  label: { fontWeight: '600' },
  row: { flexDirection: 'row', gap: 16 },
  selected: { fontWeight: '700', textDecorationLine: 'underline' },
  disabled: { opacity: 0.4 },
});
