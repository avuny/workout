import { TextInput, View } from 'react-native';
import {
  DestructiveButton,
  GhostButton,
  OutlineButton,
  PrimaryButton,
  TextField,
} from '../../ui/kit';
import { Text } from '../../ui/text';
import { useTheme } from '../../ui/theme';
import { typeStyle } from '../../ui/type-scale';
import { TARGET_FIELDS, type TargetField } from '../../../src/features/workout-templates/lib/template';
import type { ExerciseType, WorkoutTemplateDraft } from '../../../src/features/workout-templates/types';
import type { WorkoutTemplateEditorCopy } from '@avuny/workout-contracts';

export type { WorkoutTemplateEditorCopy };

export interface WorkoutTemplateEditorViewProps {
  copy: WorkoutTemplateEditorCopy & {
    exerciseFallback: string;
    newTitle: string;
    editTitle: string;
  };
  /** Screen heading (#230): "New template" creating, "Edit template" editing. */
  heading: string;
  draft: WorkoutTemplateDraft;
  exerciseNamesById: Readonly<Record<string, string>>;
  exerciseTypesById: Readonly<Record<string, ExerciseType>>;
  errors: string[];
  saving: boolean;
  onChangeTitle: (title: string) => void;
  onChangeNotes: (notes: string) => void;
  onAddExercise: () => void;
  onRemoveExercise: (index: number) => void;
  onMoveExercise: (index: number, direction: -1 | 1) => void;
  onAddSet: (exerciseIndex: number) => void;
  onRemoveSet: (exerciseIndex: number, setIndex: number) => void;
  onChangeSet: (
    exerciseIndex: number,
    setIndex: number,
    field: TargetField,
    input: string,
  ) => void;
  onSave: () => void;
  onCancel: () => void;
}

/**
 * Pure editor view: the container owns the draft, validation,
 * unsaved-changes confirmation and persistence. Target inputs follow
 * the exercise type's field matrix (`TARGET_FIELDS`).
 */
export default function WorkoutTemplateEditorView(
  props: WorkoutTemplateEditorViewProps,
) {
  const theme = useTheme();
  const { copy, draft } = props;
  return (
    <View style={{ padding: theme.spacing.lg, gap: theme.spacing.lg }}>
      <Text
        accessibilityRole="header"
        style={{ ...typeStyle('title'), color: theme.color.foreground }}
      >
        {props.heading}
      </Text>
      <TextField
        testID="template-title"
        label={copy.titleLabel}
        onChangeText={props.onChangeTitle}
        placeholder={copy.titleLabel}
        value={draft.title}
      />
      <TextField
        label={copy.notesLabel}
        onChangeText={props.onChangeNotes}
        placeholder={copy.notesLabel}
        value={draft.notes ?? ''}
      />
      {draft.exercises.length === 0 ? (
        <Text
          style={{ ...typeStyle('body'), color: theme.color.mutedForeground }}
        >
          {copy.emptyExercises}
        </Text>
      ) : null}
      {draft.exercises.map((exercise, index) => {
        const type = props.exerciseTypesById[exercise.exerciseId];
        const fields = type ? TARGET_FIELDS[type] : [];
        return (
          <View
            key={`${exercise.exerciseId}-${index}`}
            style={{
              backgroundColor: theme.color.card,
              borderColor: theme.color.border,
              borderWidth: theme.border.hairline,
              borderRadius: theme.radius.lg,
              padding: theme.spacing.lg,
              gap: theme.spacing.sm,
            }}
          >
            <Text
              style={{
                ...typeStyle('rowTitle'),
                color: theme.color.cardForeground,
              }}
            >
              {props.exerciseNamesById[exercise.exerciseId] ??
                copy.exerciseFallback}
            </Text>
            <Text
              style={{
                ...typeStyle('meta'),
                color: theme.color.mutedForeground,
              }}
            >
              {copy.targetSets(exercise.sets.length)} ·{' '}
              {copy.restSeconds(exercise.restSeconds)}
            </Text>
            {exercise.notes ? (
              <Text
                style={{
                  ...typeStyle('body'),
                  color: theme.color.mutedForeground,
                }}
              >
                {exercise.notes}
              </Text>
            ) : null}
            {exercise.sets.map((set, setIndex) => (
              <View
                key={set.id ?? setIndex}
                style={{ gap: theme.spacing.sm, marginTop: theme.spacing.sm }}
              >
                <View
                  style={{ flexDirection: 'row', gap: theme.spacing.md }}
                >
                  {fields.map((field) => (
                    <TextInput
                      accessibilityLabel={copy.targetField[field]}
                      keyboardType="decimal-pad"
                      key={field}
                      onChangeText={(input) =>
                        props.onChangeSet(index, setIndex, field, input)
                      }
                      placeholder={copy.targetField[field]}
                      placeholderTextColor={theme.color.subtleForeground}
                      style={{
                        flex: 1,
                        height: 44,
                        borderRadius: theme.radius.md,
                        paddingHorizontal: theme.spacing.md,
                        backgroundColor: theme.color.card,
                        borderWidth: theme.border.hairline,
                        borderColor: theme.color.inputBorder,
                        color: theme.color.foreground,
                        ...typeStyle('body'),
                      }}
                      value={set[field]?.toString() ?? ''}
                    />
                  ))}
                </View>
                <DestructiveButton
                  title={copy.removeSet}
                  onPress={() => props.onRemoveSet(index, setIndex)}
                />
              </View>
            ))}
            <View
              style={{
                flexDirection: 'row',
                gap: theme.spacing.md,
                marginTop: theme.spacing.sm,
              }}
            >
              <View style={{ flex: 1 }}>
                <OutlineButton
                  height={48}
                  title={copy.addSet}
                  onPress={() => props.onAddSet(index)}
                />
              </View>
              <View style={{ flex: 1 }}>
                <OutlineButton
                  height={48}
                  title={copy.moveUp}
                  onPress={() => props.onMoveExercise(index, -1)}
                />
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: theme.spacing.md }}>
              <View style={{ flex: 1 }}>
                <OutlineButton
                  height={48}
                  title={copy.moveDown}
                  onPress={() => props.onMoveExercise(index, 1)}
                />
              </View>
              <View style={{ flex: 1 }}>
                <DestructiveButton
                  title={copy.removeExercise}
                  onPress={() => props.onRemoveExercise(index)}
                />
              </View>
            </View>
          </View>
        );
      })}
      <OutlineButton
        title={copy.addExercise}
        onPress={props.onAddExercise}
        testID="template-add-exercise"
      />
      {props.errors.map((error) => (
        <Text
          accessibilityRole="alert"
          key={error}
          style={{ ...typeStyle('body'), color: theme.color.destructive }}
        >
          {error}
        </Text>
      ))}
      <View style={{ gap: theme.spacing.md }}>
        <PrimaryButton
          testID="template-save"
          title={copy.save}
          disabled={props.saving}
          loading={props.saving}
          onPress={props.onSave}
        />
        <GhostButton title={copy.cancel} onPress={props.onCancel} />
      </View>
    </View>
  );
}
