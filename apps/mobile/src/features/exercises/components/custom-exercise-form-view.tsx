import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
// Themed Text, not react-native's (platform black in both schemes; see
// exercise-list-view.tsx and comment 7827228938).
import { GhostButton, PrimaryButton, TextField } from '../../../ui/kit';
import { Text } from '../../../ui/text';
import { useTheme } from '../../../ui/theme';
import { typeStyle } from '../../../ui/type-scale';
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

  // Enum options are chips, never underlined text: the selected chip
  // takes the primary tint surface, the rest sit on the card surface.
  // Each chip carries a testID keyed by group and the underlying contract
  // value, never its label: labels translate (#231), values do not, and
  // the capture harness selects chips by that id in every locale.
  function chips<T extends string>(
    group: string,
    label: string,
    options: readonly T[],
    selected: (option: T) => boolean,
    onPress: (option: T) => void,
  ) {
    return (
      <View style={{ gap: theme.spacing.sm }}>
        <Text
          accessibilityRole="header"
          style={{ ...typeStyle('label'), color: theme.color.foreground }}
        >
          {label}
        </Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
            {options.map((option) => {
              const isSelected = selected(option);
              return (
                <Pressable
                  key={option}
                  testID={`custom-exercise-${group}-${option}`}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  onPress={() => onPress(option)}
                  style={{
                    borderRadius: theme.radius.pill,
                    borderWidth: theme.border.hairline,
                    borderColor: isSelected
                      ? theme.color.primaryBorder
                      : theme.color.border,
                    backgroundColor: isSelected
                      ? theme.color.primaryTint
                      : theme.color.card,
                    paddingHorizontal: theme.spacing.md,
                    paddingVertical: theme.spacing.sm,
                  }}
                >
                  <Text
                    style={{
                      ...typeStyle('chip'),
                      color: isSelected
                        ? theme.color.primaryTintForeground
                        : theme.color.mutedForeground,
                    }}
                  >
                    {copy.enumLabels[option] ?? enumLabel(option)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </ScrollView>
      </View>
    );
  }

  return (
    <ScrollView
      contentContainerStyle={{
        gap: theme.spacing.lg,
        padding: theme.spacing.lg,
      }}
    >
      <Text
        accessibilityRole="header"
        style={{ ...typeStyle('title'), color: theme.color.foreground }}
      >
        {copy.title}
      </Text>
      {error ? (
        <Text style={{ ...typeStyle('body'), color: theme.color.destructive }}>
          {error}
        </Text>
      ) : null}
      <TextField
        accessibilityLabel={copy.namePlaceholder}
        label={copy.namePlaceholder}
        onChangeText={(name) => setInput((current) => ({ ...current, name }))}
        placeholder={copy.namePlaceholder}
        value={input.name}
      />
      {chips(
        'equipment',
        copy.equipment,
        EQUIPMENT_OPTIONS,
        (o) => input.equipment === o,
        (equipment) => setInput((current) => ({ ...current, equipment })),
      )}
      {chips(
        'primary-muscle',
        copy.primaryMuscle,
        MUSCLE_OPTIONS,
        (o) => input.primaryMuscle === o,
        (primaryMuscle) =>
          setInput((current) => ({ ...current, primaryMuscle })),
      )}
      {chips(
        'secondary-muscles',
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
        'type',
        copy.type,
        EXERCISE_TYPE_OPTIONS,
        (o) => input.exerciseType === o,
        (exerciseType) => setInput((current) => ({ ...current, exerciseType })),
      )}
      <View style={{ gap: theme.spacing.md }}>
        <PrimaryButton
          disabled={!valid}
          onPress={() => onSave(input)}
          title={copy.save}
        />
        <GhostButton onPress={onCancel} title={copy.cancel} />
      </View>
    </ScrollView>
  );
}
