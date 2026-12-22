import { useState } from 'react';
import { Alert } from 'react-native';
import WorkoutTemplateEditorView from '../../../../components/avuny/workout-templates/template-editor-view';
import { loadLocalSession } from '../../auth';
import {
  defaultEntitlements,
  loadEffectiveEntitlements,
} from '../../../entitlements';
import {
  ExercisePickerView,
  type Exercise as PickerExercise,
} from '../../workouts';
import { templatesCopy, workoutCopy } from '../../../i18n/screen-copy';
import { createTranslator } from '../../../i18n/translate';
import {
  cancelWorkoutTemplateEditor,
  saveWorkoutTemplateDraft,
} from '../lib/editor';
import { getLocalWorkoutTemplateRepository } from '../lib/local-repository';
import { resolveWorkoutTemplateOwner } from '../lib/owner';
import type { WorkoutTemplateRepository } from '../lib/repository';
import {
  DEFAULT_REST_SECONDS,
  moveItem,
  workoutTemplateToDraft,
  type TargetField,
} from '../lib/template';
import type {
  ExerciseType,
  WorkoutTemplate,
  WorkoutTemplateDraft,
} from '../types';

export interface WorkoutTemplateEditorScreenProps {
  /** Template being edited; omitted when creating. Examples are read-only. */
  existing?: WorkoutTemplate;
  initialDraft?: WorkoutTemplateDraft;
  repository?: WorkoutTemplateRepository;
  /** Explicit null = guest; omitted resolves the signed-in local session. */
  ownerUserId?: string | null;
  exerciseNamesById: Readonly<Record<string, string>>;
  exerciseTypesById: Readonly<Record<string, ExerciseType>>;
  /** Local catalog rows for the add-exercise picker (Slice 3 join). */
  pickerExercises?: readonly PickerExercise[];
  limits?: Readonly<Partial<Record<string, number | null>>>;
  locale?: 'en' | 'ar';
  onSaved: (template: WorkoutTemplate) => void;
  onClose: () => void;
}

function newLocalId(): string {
  const c = globalThis.crypto as Crypto | undefined;
  if (c?.randomUUID) return c.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const r = Math.floor(Math.random() * 16);
    return (ch === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

/**
 * Editor container (spec R1): owns the draft, validation, the
 * unsaved-changes confirm and local persistence; the pure view only
 * renders copy + draft. Save closes only on success — errors stay in
 * the editor. Exercise picking is agent-019's Slice 3 surface; this
 * container receives names/types by id; the add-exercise picker is
 * Slice 5's pure view over the local catalog rows the route loads.
 * Navigation stays with the route (callbacks out).
 */
export default function WorkoutTemplateEditorScreen(
  props: WorkoutTemplateEditorScreenProps,
) {
  const t = createTranslator(props.locale ?? 'en');
  const copy = templatesCopy(t).editor;
  const [original] = useState<WorkoutTemplateDraft>(
    () =>
      props.initialDraft ??
      (props.existing
        ? workoutTemplateToDraft(props.existing)
        : { title: '', notes: null, exercises: [] }),
  );
  const [draft, setDraft] = useState(original);
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerQuery, setPickerQuery] = useState('');

  async function onSave() {
    if (saving) return;
    setSaving(true);
    try {
      const ownerUserId = await resolveWorkoutTemplateOwner(
        props.ownerUserId,
        loadLocalSession,
      );
      const repository =
        props.repository ?? (await getLocalWorkoutTemplateRepository());
      // Slice 7 (#15): new-template creation gates on the cached
      // entitlements on the default path; edits never re-check.
      const limits =
        props.limits ??
        (props.repository
          ? undefined
          : await loadEffectiveEntitlements(ownerUserId)
              .catch(() => defaultEntitlements(new Date()))
              .then((entitlements) => entitlements.limits));
      const result = await saveWorkoutTemplateDraft({
        draft,
        existing: props.existing,
        repository,
        ownerUserId,
        exerciseTypesById: props.exerciseTypesById,
        limits,
        newId: newLocalId,
        now: new Date().toISOString(),
      });
      if (result.ok) {
        props.onSaved(result.template);
      } else {
        setErrors(result.errors.map((code) => copy.errors[code]));
      }
    } catch {
      setErrors([copy.saveError]);
    } finally {
      setSaving(false);
    }
  }

  function onCancel() {
    if (cancelWorkoutTemplateEditor(original, draft) === 'close') {
      props.onClose();
      return;
    }
    Alert.alert(copy.discardTitle, copy.discardBody, [
      { text: copy.keepEditing, style: 'cancel' },
      { text: copy.discard, style: 'destructive', onPress: props.onClose },
    ]);
  }

  if (pickerOpen) {
    return (
      <ExercisePickerView
        copy={workoutCopy(t).picker}
        error={null}
        exercises={props.pickerExercises ?? []}
        loading={false}
        onClose={() => setPickerOpen(false)}
        onQueryChange={setPickerQuery}
        onSelect={(exercise) => {
          setDraft({
            ...draft,
            exercises: [
              ...draft.exercises,
              {
                exerciseId: exercise.id,
                restSeconds: DEFAULT_REST_SECONDS,
                notes: null,
                sets: [
                  {
                    weightKg: null,
                    reps: null,
                    durationSeconds: null,
                    distanceMeters: null,
                  },
                ],
              },
            ],
          });
          setPickerOpen(false);
        }}
        query={pickerQuery}
      />
    );
  }

  const updateExercise = (
    index: number,
    change: (
      exercise: WorkoutTemplateDraft['exercises'][number],
    ) => WorkoutTemplateDraft['exercises'][number],
  ) =>
    setDraft({
      ...draft,
      exercises: draft.exercises.map((exercise, i) =>
        i === index ? change(exercise) : exercise,
      ),
    });

  return (
    <WorkoutTemplateEditorView
      copy={copy}
      heading={props.existing ? copy.editTitle : copy.newTitle}
      draft={draft}
      errors={errors}
      exerciseNamesById={props.exerciseNamesById}
      exerciseTypesById={props.exerciseTypesById}
      onAddExercise={() => setPickerOpen(true)}
      onAddSet={(index) =>
        updateExercise(index, (exercise) => ({
          ...exercise,
          sets: [
            ...exercise.sets,
            {
              weightKg: null,
              reps: null,
              durationSeconds: null,
              distanceMeters: null,
            },
          ],
        }))
      }
      onChangeSet={(index, setIndex, field: TargetField, input) => {
        const trimmed = input.trim().replace(',', '.');
        const value = trimmed === '' ? null : Number(trimmed);
        updateExercise(index, (exercise) => ({
          ...exercise,
          sets: exercise.sets.map((set, i) =>
            i === setIndex
              ? { ...set, [field]: Number.isFinite(value) ? value : null }
              : set,
          ),
        }));
      }}
      onRemoveSet={(index, setIndex) =>
        updateExercise(index, (exercise) => ({
          ...exercise,
          sets: exercise.sets.filter((_, i) => i !== setIndex),
        }))
      }
      onCancel={onCancel}
      onChangeNotes={(notes) => setDraft({ ...draft, notes })}
      onChangeTitle={(title) => setDraft({ ...draft, title })}
      onMoveExercise={(index, direction) =>
        setDraft({
          ...draft,
          exercises: moveItem(draft.exercises, index, index + direction),
        })
      }
      onRemoveExercise={(index) =>
        setDraft({
          ...draft,
          exercises: draft.exercises.filter((_, i) => i !== index),
        })
      }
      onSave={() => void onSave()}
      saving={saving}
    />
  );
}
