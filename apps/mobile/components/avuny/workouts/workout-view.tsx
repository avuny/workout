import { useEffect } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../../ui/text';
import { StoreField } from '../../ui/store-field';
import { useTheme } from '../../ui/theme';
import { PrimaryButton } from '../../ui/kit';
import { typeStyle } from '../../ui/type-scale';
import { contentDirection } from '../../../src/i18n/content-direction';
import { NowProvider, useNow } from './now-context';
import { setFieldsForExerciseType, type SetField } from '../../../src/features/workouts/lib/set-inputs';
import { elapsedSeconds, restRemainingSeconds } from '../../../src/features/workouts/lib/timing';
import { displayWeight, formatDuration, formatWeight } from '../../../src/features/workouts/lib/units';
import { summarizeWorkout, workoutTitle } from '../../../src/features/workouts/lib/workout-logic';
import type {
  SetMeasurements,
  WeightUnit,
  WorkoutDetail,
  WorkoutSet,
} from '../../../src/features/workouts/types';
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
  /**
   * A frozen clock, for tests and screenshots. The screen does not pass it:
   * NowProvider ticks once a second and only the two durations re-render,
   * never the session tree (see now-context.tsx for why that matters).
   */
  now?: Date;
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
        {/* The start action, and it is a control rather than the label
            #227 removed: that ruling struck an orphan heading sitting
            between this line and "My Templates" with nothing of its
            own under it (#65, PR #227 comment 7854778282). This one
            starts a session, which is the door the logging spec's
            step 1 needs and the only start path in the app until now
            was a template card (issue #240). */}
        <View style={styles.start}>
          <PrimaryButton
            title={copy.startEmpty}
            onPress={props.onStart}
            testID="workout-start-empty"
          />
        </View>
      </View>
    );
  }

  // Volume and sets do not depend on the clock; the two durations do, and
  // both are consumers of NowProvider, so a tick cannot re-render this tree.
  const summary = summarizeWorkout(detail, props.now ?? new Date());
  // The strip's acceptance is two independent artefacts (#240): this line and
  // the frame that shows the pixels. The line is printed here, where the values
  // are derived from the same summary the strip renders and the same strings it
  // draws - not from a string the component was handed - because a log that can
  // drift from the screen can pass while the screen is wrong.
  const stripSets = `${summary.completedSetCount}/${summary.totalSetCount}`;
  const stripVolume = formatWeight(summary.volumeKg, props.weightUnit, copy);
  useEffect(() => {
    console.log(`[workout] strip: sets=${stripSets} volume=${stripVolume}`);
  }, [stripSets, stripVolume]);
  return (
    <NowProvider frozen={props.now}>
      {/* keyboardShouldPersistTaps="handled": with the default ("never") the
          first tap after typing is swallowed by the keyboard dismissing itself,
          so Complete set and Add set silently do nothing for a person with the
          keyboard still up (#240). The harness retried those taps for weeks,
          which is why the defect read as a harness quirk. */}
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.title}>
          {workoutTitle(detail.workout, copy.defaultTitle)}
        </Text>
        <SessionElapsed
          copy={copy}
          onSkipRest={props.onSkipRest}
          workout={detail.workout}
        />
        {/* The feedback loop the logging spec calls its key interaction
          rule (step 4): every completed set moves Sets and Volume. Both
          are derived from the rows on every render, never accumulated in
          view state, so a relaunch cannot leave them ahead of the data. */}
        <View style={styles.strip} testID="workout-strip">
          <View style={styles.stat}>
            <Text
              style={{
                ...typeStyle('statLabel'),
                color: theme.color.mutedForeground,
              }}
            >
              {copy.strip.duration}
            </Text>
            <Text
              accessibilityLiveRegion="none"
              importantForAccessibility="no"
              style={{
                ...typeStyle('statValue'),
                color: theme.color.foreground,
                fontVariant: ['tabular-nums'],
              }}
              testID="workout-strip-duration"
            >
              <StripDuration workout={detail.workout} />
            </Text>
          </View>
          <View style={styles.stat}>
            <Text
              style={{
                ...typeStyle('statLabel'),
                color: theme.color.mutedForeground,
              }}
            >
              {copy.strip.volume}
            </Text>
            <Text
              style={{
                ...typeStyle('statValue'),
                color: theme.color.foreground,
              }}
              testID="workout-strip-volume"
            >
              {stripVolume}
            </Text>
          </View>
          <View style={styles.stat}>
            <Text
              style={{
                ...typeStyle('statLabel'),
                color: theme.color.mutedForeground,
              }}
            >
              {copy.strip.sets}
            </Text>
            <Text
              style={{
                ...typeStyle('statValue'),
                color: theme.color.foreground,
              }}
              testID="workout-strip-sets"
            >
              {stripSets}
            </Text>
          </View>
        </View>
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
                  onPress={() =>
                    props.onRemoveExercise(entry.workoutExercise.id)
                  }
                >
                  <Text>{copy.remove}</Text>
                </Pressable>
              </View>
            </View>

            {entry.sets.map((set, setIndex) => {
              const hint =
                props.hintsByExerciseId[entry.exercise.id]?.[setIndex];
              return (
                <View key={set.id} style={styles.setRow}>
                  <Text style={styles.setNumber}>{setIndex + 1}</Text>
                  {setFieldsForExerciseType(entry.exercise.exerciseType).map(
                    (field) => (
                      <View key={field} style={styles.field}>
                        <Text>{fieldLabel(copy, field, props.weightUnit)}</Text>
                        <StoreField
                          className="text-foreground"
                          placeholderTextColor={theme.color.subtleForeground}
                          testID={`workout-set-${exerciseIndex}-${setIndex}-${field}`}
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
                    testID={`workout-set-${exerciseIndex}-${setIndex}-complete`}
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
              testID={`workout-exercise-${exerciseIndex}-add-set`}
            >
              <Text>{copy.addSet}</Text>
            </Pressable>
          </View>
        ))}

        <Pressable
          accessibilityRole="button"
          onPress={props.onAddExercise}
          testID="workout-add-exercise"
        >
          <Text>{copy.addExercise}</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={props.onFinish}
          style={styles.primary}
          testID="workout-finish"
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
    </NowProvider>
  );
}

/**
 * The elapsed line and the skip-rest control. A consumer of NowProvider, so
 * the second-by-second tick re-renders this and nothing else.
 */
function SessionElapsed({
  copy,
  onSkipRest,
  workout,
}: {
  copy: WorkoutViewProps['copy'];
  onSkipRest: () => void;
  workout: WorkoutDetail['workout'];
}) {
  const now = useNow();
  const rest = restRemainingSeconds(workout, now);
  return (
    <>
      {/* Two things, and neither is about the harness.
          Tabular figures: proportional digits change the string's width as the
          seconds roll, and a text node whose width changes re-measures its
          parent, which is why the ScrollView appeared beside the TextView in
          the accessibility stream. Equal-width digits keep the line still.
          Not announced: a screen reader reading the elapsed time aloud every
          second would make a session unusable, and a value that changes on a
          timer is exactly what a live region is not for. */}
      <Text
        accessibilityLiveRegion="none"
        importantForAccessibility="no"
        style={{ fontVariant: ['tabular-nums'] }}
      >
        {formatDuration(elapsedSeconds(workout, now))}
        {rest > 0 ? ` \u00b7 ${copy.rest} ${formatDuration(rest)}` : ''}
      </Text>
      {rest > 0 ? (
        <Pressable accessibilityRole="button" onPress={onSkipRest}>
          <Text>{copy.skipRest}</Text>
        </Pressable>
      ) : null}
    </>
  );
}

/** The strip's Duration value: the same tick, one node. */
function StripDuration({ workout }: { workout: WorkoutDetail['workout'] }) {
  const now = useNow();
  return <>{formatDuration(elapsedSeconds(workout, now))}</>;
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
  // A set row on a 360dp phone has to hold a number, one or two fields and two
  // actions. Fixed widths do not fit and nothing shrinks by default in Yoga, so
  // the fields collapsed to a character wide and a two-digit weight wrapped
  // onto its own line. The fields share what is left instead, and the actions
  // keep their natural width.
  setRow: { alignItems: 'center', flexDirection: 'row', gap: 8 },
  field: { flex: 1, gap: 2, minWidth: 56 },
  setNumber: { minWidth: 12 },
  confirm: { gap: 8 },
  primary: { paddingVertical: 12 },
  primaryText: { fontSize: 17, fontWeight: '700' },
  // The start action sits directly under the empty line, so the tab's
  // first useful control is reachable without a scroll on a small phone.
  start: { marginTop: 4 },
  strip: { flexDirection: 'row', gap: 12 },
  stat: { flex: 1, gap: 2 },
});
