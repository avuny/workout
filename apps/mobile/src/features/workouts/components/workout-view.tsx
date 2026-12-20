import {
  Pressable,
  ScrollView,
  StyleSheet,
    TextInput,
  View,
} from 'react-native';
import { Text } from '../../../ui/text';
import { useTheme } from '../../../ui/theme';
import { contentDirection } from '../../../i18n/content-direction';
import { setFieldsForExerciseType, type SetField } from '../lib/set-inputs';
import { elapsedSeconds, restRemainingSeconds } from '../lib/timing';
import { displayWeight, formatDuration } from '../lib/units';
import { workoutTitle } from '../lib/workout-logic';
import type {
  SetMeasurements,
  WeightUnit,
  WorkoutDetail,
  WorkoutSet,
} from '../types';
import type { WorkoutCopy } from '@avuny/workout-contracts';

export type { WorkoutCopy };

export interface WorkoutViewProps {
  copy: WorkoutCopy & {
    setFieldLabel: (exercise: string, set: number, field: string) => string;
    defaultTitle: (date: string) => string;
  };
  detail: WorkoutDetail | null;
  loading: boolean;
  error: string | null;
  now: Date;
  weightUnit: WeightUnit;
  /** Previous-value hints by exercise ID, matched by set position. */
  hintsByExerciseId: Readonly<Record<string, readonly SetMeasurements[]>>;
  confirmingDiscard: boolean;
  onStart: () => void;
  onAddExercise: () => void;
  onRemoveExercise: (workoutExerciseId: string) => void;
  onMoveExercise: (workoutExerciseId: string, toIndex: number) => void;
  onAddSet: (workoutExerciseId: string) => void;
  onRemoveSet: (setId: string) => void;
  onSetFieldChange: (setId: string, field: SetField, input: string) => void;
  onToggleSetComplete: (set: WorkoutSet) => void;
  onSkipRest: () => void;
  onFinish: () => void;
  onDiscard: () => void;
  onConfirmDiscard: () => void;
  onCancelDiscard: () => void;
  onWeightUnitChange: (unit: WeightUnit) => void;
}

function fieldLabel(copy: WorkoutCopy, field: SetField, unit: WeightUnit) {
  switch (field) {
    case 'weightKg':
      return unit === 'lb' ? copy.weightLb : copy.weightKg;
    case 'reps':
      return copy.reps;
    case 'durationSeconds':
      return copy.durationSeconds;
    case 'distanceMeters':
      return copy.distanceMeters;
  }
}

function fieldValue(
  set: WorkoutSet,
  field: SetField,
  unit: WeightUnit,
): string {
  const value = set[field];
  if (value === null) return '';
  if (field === 'weightKg')
    return String(Number(displayWeight(value, unit).toFixed(1)));
  return String(value);
}

function hintValue(
  hint: SetMeasurements | undefined,
  field: SetField,
  unit: WeightUnit,
): string {
  if (!hint) return '';
  const value = hint[field];
  if (value === null) return '';
  if (field === 'weightKg')
    return String(Number(displayWeight(value, unit).toFixed(1)));
  return String(value);
}

/**
 * Pure active-workout view (books web pattern): copy and data arrive
 * as props, every mutation leaves through a callback, and the
 * container owns local-DB writes. Elapsed and rest time derive from
 * persisted timestamps plus the `now` prop.
 */
export function WorkoutView(props: WorkoutViewProps) {
  // The input's own text colour comes from the theme, like every other
  // colour on this screen: a TextInput with no colour paints platform black
  // whatever the scheme (issue 178).
  const theme = useTheme();
  const { copy, detail } = props;
  if (props.loading) {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>{copy.title}</Text>
        <Text>{copy.loading}</Text>
      </View>
    );
  }
  if (!detail) {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>{copy.title}</Text>
        {props.error ? (
          <Text accessibilityRole="alert">{props.error}</Text>
        ) : null}
        <Text>{copy.empty}</Text>
        {/* No "Start workout" label (#65, owner's ruling in PR #227
            comment 7854778282): it sat between this empty line and
            "My Templates" with nothing of its own under it, a third
            Workout label under the screen title and the tab bar.
            Dropped, not given content; the template sections below
            are the top-level sections of this tab. */}
      </View>
    );
  }

  const rest = restRemainingSeconds(detail.workout, props.now);
  return (
    <ScrollView
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.title}>{workoutTitle(detail.workout, copy.defaultTitle)}</Text>
      <Text>
        {formatDuration(elapsedSeconds(detail.workout, props.now))}
        {rest > 0 ? ` · ${copy.rest} ${formatDuration(rest)}` : ''}
      </Text>
      {rest > 0 ? (
        <Pressable accessibilityRole="button" onPress={props.onSkipRest}>
          <Text>{copy.skipRest}</Text>
        </Pressable>
      ) : null}
      {props.error ? (
        <Text accessibilityRole="alert">{props.error}</Text>
      ) : null}
      <View style={styles.row}>
        {(['kg', 'lb'] as const).map((unit) => (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: props.weightUnit === unit }}
            key={unit}
            onPress={() => props.onWeightUnitChange(unit)}
          >
            <Text
              style={props.weightUnit === unit ? styles.selected : undefined}
            >
              {unit}
            </Text>
          </Pressable>
        ))}
      </View>

      {detail.exercises.map((entry, exerciseIndex) => (
        <View key={entry.workoutExercise.id} style={styles.exercise}>
          <View style={styles.header}>
            <Text
              style={[
                styles.exerciseTitle,
                { writingDirection: contentDirection(entry.exercise.name) },
              ]}
            >
              {entry.exercise.name}
            </Text>
            <View style={styles.row}>
              <Pressable
                accessibilityRole="button"
                disabled={exerciseIndex === 0}
                onPress={() =>
                  props.onMoveExercise(
                    entry.workoutExercise.id,
                    exerciseIndex - 1,
                  )
                }
              >
                <Text>{copy.moveUp}</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={exerciseIndex === detail.exercises.length - 1}
                onPress={() =>
                  props.onMoveExercise(
                    entry.workoutExercise.id,
                    exerciseIndex + 1,
                  )
                }
              >
                <Text>{copy.moveDown}</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => props.onRemoveExercise(entry.workoutExercise.id)}
              >
                <Text>{copy.remove}</Text>
              </Pressable>
            </View>
          </View>

          {entry.sets.map((set, setIndex) => {
            const hint = props.hintsByExerciseId[entry.exercise.id]?.[setIndex];
            return (
              <View key={set.id} style={styles.setRow}>
                <Text>{setIndex + 1}</Text>
                {setFieldsForExerciseType(entry.exercise.exerciseType).map(
                  (field) => (
                    <View key={field} style={styles.field}>
                      <Text>{fieldLabel(copy, field, props.weightUnit)}</Text>
                      <TextInput
                      style={{ color: theme.color.foreground }}
                      placeholderTextColor={theme.color.subtleForeground}
                        accessibilityLabel={copy.setFieldLabel(
                          entry.exercise.name,
                          setIndex + 1,
                          fieldLabel(copy, field, props.weightUnit),
                        )}
                        keyboardType="decimal-pad"
                        onChangeText={(input) =>
                          props.onSetFieldChange(set.id, field, input)
                        }
                        placeholder={
                          hintValue(hint, field, props.weightUnit)
                            ? `${copy.previous} ${hintValue(hint, field, props.weightUnit)}`
                            : undefined
                        }
                        value={fieldValue(set, field, props.weightUnit)}
                      />
                    </View>
                  ),
                )}
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: set.completedAt !== null }}
                  onPress={() => props.onToggleSetComplete(set)}
                >
                  <Text style={set.completedAt ? styles.selected : undefined}>
                    {set.completedAt ? copy.completed : copy.complete}
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => props.onRemoveSet(set.id)}
                >
                  <Text>{copy.remove}</Text>
                </Pressable>
              </View>
            );
          })}

          <Pressable
            accessibilityRole="button"
            onPress={() => props.onAddSet(entry.workoutExercise.id)}
          >
            <Text>{copy.addSet}</Text>
          </Pressable>
        </View>
      ))}

      <Pressable accessibilityRole="button" onPress={props.onAddExercise}>
        <Text>{copy.addExercise}</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        onPress={props.onFinish}
        style={styles.primary}
      >
        <Text style={styles.primaryText}>{copy.finish}</Text>
      </Pressable>
      {props.confirmingDiscard ? (
        <View style={styles.confirm}>
          <Text>{copy.discardConfirm}</Text>
          <View style={styles.row}>
            <Pressable
              accessibilityRole="button"
              onPress={props.onConfirmDiscard}
            >
              <Text>{copy.discardYes}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={props.onCancelDiscard}
            >
              <Text>{copy.discardNo}</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <Pressable accessibilityRole="button" onPress={props.onDiscard}>
          <Text>{copy.discard}</Text>
        </Pressable>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12, padding: 16 },
  title: { fontSize: 24, fontWeight: '700' },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  row: { flexDirection: 'row', gap: 16 },
  selected: { fontWeight: '700', textDecorationLine: 'underline' },
  exercise: { gap: 8, paddingVertical: 8 },
  // flexShrink so a long name wraps inside the header row instead of
  // pushing the controls off the edge; direction comes from the name
  // itself (#179).
  exerciseTitle: { flexShrink: 1, fontSize: 18, fontWeight: '600' },
  setRow: { alignItems: 'center', flexDirection: 'row', gap: 12 },
  field: { gap: 2, minWidth: 72 },
  confirm: { gap: 8 },
  primary: { paddingVertical: 12 },
  primaryText: { fontSize: 17, fontWeight: '700' },
});
