import { Pressable, Text, TextInput, View } from 'react-native';
import type { WorkoutTemplateEditorErrorCode } from '../lib/editor';
import { TARGET_FIELDS, type TargetField } from '../lib/template';
import type { ExerciseType, WorkoutTemplateDraft } from '../types';

export interface WorkoutTemplateEditorCopy {
  titleLabel: string;
  notesLabel: string;
  save: string;
  cancel: string;
  addExercise: string;
  addSet: string;
  removeSet: string;
  removeExercise: string;
  moveUp: string;
  moveDown: string;
  restSeconds: (seconds: number) => string;
  targetSets: (count: number) => string;
  targetField: Record<TargetField, string>;
  emptyExercises: string;
  discardTitle: string;
  discardBody: string;
  keepEditing: string;
  discard: string;
  saveError: string;
  errors: Record<WorkoutTemplateEditorErrorCode, string>;
}

export interface WorkoutTemplateEditorViewProps {
  copy: WorkoutTemplateEditorCopy;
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
  const { copy, draft } = props;
  return (
    <View>
      <TextInput
        accessibilityLabel={copy.titleLabel}
        onChangeText={props.onChangeTitle}
        placeholder={copy.titleLabel}
        value={draft.title}
      />
      <TextInput
        accessibilityLabel={copy.notesLabel}
        onChangeText={props.onChangeNotes}
        placeholder={copy.notesLabel}
        value={draft.notes ?? ''}
      />
      {draft.exercises.length === 0 ? <Text>{copy.emptyExercises}</Text> : null}
      {draft.exercises.map((exercise, index) => {
        const type = props.exerciseTypesById[exercise.exerciseId];
        const fields = type ? TARGET_FIELDS[type] : [];
        return (
          <View key={`${exercise.exerciseId}-${index}`}>
            <Text>
              {props.exerciseNamesById[exercise.exerciseId] ?? 'Exercise'}
            </Text>
            <Text>
              {copy.targetSets(exercise.sets.length)} ·{' '}
              {copy.restSeconds(exercise.restSeconds)}
            </Text>
            {exercise.notes ? <Text>{exercise.notes}</Text> : null}
            {exercise.sets.map((set, setIndex) => (
              <View key={set.id ?? setIndex}>
                {fields.map((field) => (
                  <TextInput
                    accessibilityLabel={copy.targetField[field]}
                    keyboardType="decimal-pad"
                    key={field}
                    onChangeText={(input) =>
                      props.onChangeSet(index, setIndex, field, input)
                    }
                    placeholder={copy.targetField[field]}
                    value={set[field]?.toString() ?? ''}
                  />
                ))}
                <Pressable
                  accessibilityRole="button"
                  onPress={() => props.onRemoveSet(index, setIndex)}
                >
                  <Text>{copy.removeSet}</Text>
                </Pressable>
              </View>
            ))}
            <Pressable
              accessibilityRole="button"
              onPress={() => props.onAddSet(index)}
            >
              <Text>{copy.addSet}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => props.onMoveExercise(index, -1)}
            >
              <Text>{copy.moveUp}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => props.onMoveExercise(index, 1)}
            >
              <Text>{copy.moveDown}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => props.onRemoveExercise(index)}
            >
              <Text>{copy.removeExercise}</Text>
            </Pressable>
          </View>
        );
      })}
      <Pressable accessibilityRole="button" onPress={props.onAddExercise}>
        <Text>{copy.addExercise}</Text>
      </Pressable>
      {props.errors.map((error) => (
        <Text accessibilityRole="alert" key={error}>
          {error}
        </Text>
      ))}
      <Pressable
        accessibilityRole="button"
        disabled={props.saving}
        onPress={props.onSave}
      >
        <Text>{copy.save}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={props.onCancel}>
        <Text>{copy.cancel}</Text>
      </Pressable>
    </View>
  );
}
