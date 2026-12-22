import {
  Pressable,
  ScrollView,
  StyleSheet,
    TextInput,
  View,
} from 'react-native';
import { Text } from '../../ui/text';
import { useTheme } from '../../ui/theme';
import {
  displayWeight,
  formatDuration,
  setFieldsForExerciseType,
  type SetField,
  type WeightUnit,
} from '../../../src/features/workouts';
import type { HistoryEntry } from '../../../src/features/history/lib/history';
import type { HistoryDetailCopy } from '@avuny/workout-contracts';

export interface HistoryDetailViewProps {
  copy: HistoryDetailCopy & {
    setFieldLabel: (exercise: string, set: number, field: string) => string;
  };
  entry: HistoryEntry;
  weightUnit: WeightUnit;
  titleDraft: string;
  confirmingDelete: boolean;
  error: string | null;
  onBack: () => void;
  onTitleDraftChange: (title: string) => void;
  onSaveTitle: () => void;
  onSetFieldChange: (setId: string, field: SetField, input: string) => void;
  onDelete: () => void;
  onConfirmDelete: () => void;
  onCancelDelete: () => void;
}

function fieldLabel(
  copy: HistoryDetailCopy,
  field: SetField,
  unit: WeightUnit,
) {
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

/**
 * Pure history detail view: open, edit set values and title, and
 * delete with confirmation. Mutations leave through callbacks; the
 * container owns local-DB writes and shows the persisted result.
 * Destructive delete confirms first and closes only on success,
 * which the container signals by leaving this view.
 */
export function HistoryDetailView(props: HistoryDetailViewProps) {
  // The input's own text colour comes from the theme, like every other
  // colour on this screen: a TextInput with no colour paints platform black
  // whatever the scheme (issue 178).
  const theme = useTheme();
  const { copy, entry } = props;
  return (
    <ScrollView
      contentContainerStyle={styles.container}
      // Fields and controls share this container, so the first tap after typing
      // has to land rather than close the keyboard (#268).
      keyboardShouldPersistTaps="handled"
    >
      <Pressable accessibilityRole="button" onPress={props.onBack}>
        <Text>{copy.back}</Text>
      </Pressable>
      <Text style={styles.title}>{entry.title}</Text>
      <Text>
        {entry.detail.workout.startedAt.slice(0, 10)} ·{' '}
        {formatDuration(entry.summary.durationSeconds)}
      </Text>
      {props.error ? (
        <Text accessibilityRole="alert">{props.error}</Text>
      ) : null}
      <View style={styles.field}>
        <Text>{copy.titleLabel}</Text>
        <TextInput
        style={{ color: theme.color.foreground }}
        placeholderTextColor={theme.color.subtleForeground}
          accessibilityLabel={copy.titleLabel}
          onChangeText={props.onTitleDraftChange}
          value={props.titleDraft}
        />
      </View>
      <Pressable accessibilityRole="button" onPress={props.onSaveTitle}>
        <Text>{copy.saveTitle}</Text>
      </Pressable>

      {entry.detail.exercises.map((exerciseEntry) => (
        <View key={exerciseEntry.workoutExercise.id} style={styles.exercise}>
          <Text style={styles.exerciseTitle}>
            {exerciseEntry.exercise.name}
          </Text>
          {exerciseEntry.sets.map((set, setIndex) => (
            <View key={set.id} style={styles.setRow}>
              <Text>{setIndex + 1}</Text>
              {setFieldsForExerciseType(
                exerciseEntry.exercise.exerciseType,
              ).map((field) => {
                const value = set[field];
                const display =
                  value === null
                    ? ''
                    : field === 'weightKg'
                      ? String(
                          Number(
                            displayWeight(value, props.weightUnit).toFixed(1),
                          ),
                        )
                      : String(value);
                return (
                  <View key={field} style={styles.field}>
                    <Text>{fieldLabel(copy, field, props.weightUnit)}</Text>
                    <TextInput
                    style={{ color: theme.color.foreground }}
                    placeholderTextColor={theme.color.subtleForeground}
                      accessibilityLabel={copy.setFieldLabel(
                        exerciseEntry.exercise.name,
                        setIndex + 1,
                        fieldLabel(copy, field, props.weightUnit),
                      )}
                      keyboardType="decimal-pad"
                      onChangeText={(input) =>
                        props.onSetFieldChange(set.id, field, input)
                      }
                      value={display}
                    />
                  </View>
                );
              })}
              {set.completedAt ? <Text>{copy.completed}</Text> : null}
            </View>
          ))}
        </View>
      ))}

      {props.confirmingDelete ? (
        <View style={styles.confirm}>
          <Text>{copy.deleteConfirm}</Text>
          <View style={styles.row}>
            <Pressable
              accessibilityRole="button"
              onPress={props.onConfirmDelete}
            >
              <Text>{copy.deleteYes}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={props.onCancelDelete}
            >
              <Text>{copy.deleteNo}</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <Pressable accessibilityRole="button" onPress={props.onDelete}>
          <Text>{copy.delete}</Text>
        </Pressable>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12, padding: 16 },
  title: { fontSize: 24, fontWeight: '700' },
  row: { flexDirection: 'row', gap: 16 },
  exercise: { gap: 8, paddingVertical: 8 },
  exerciseTitle: { fontSize: 18, fontWeight: '600' },
  setRow: { alignItems: 'center', flexDirection: 'row', gap: 12 },
  field: { gap: 2, minWidth: 72 },
  confirm: { gap: 8 },
});
