import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, Text } from 'react-native';
import { loadLocalSession } from '../src/features/auth';
import {
  getLocalWorkoutTemplateRepository,
  resolveWorkoutTemplateOwner,
  WorkoutTemplateEditorScreen,
  type ExerciseType,
  type WorkoutTemplate,
} from '../src/features/workout-templates';
import {
  getLocalWorkoutRepository,
  type Exercise,
} from '../src/features/workouts';
import { useLocale } from '../src/i18n';
import { templatesCopy } from '../src/i18n/screen-copy';
import { createTranslator } from '../src/i18n/translate';

/**
 * Template editor route (thin, spec R1): loads the template being
 * edited (if any) and the local exercise catalog rows for the
 * picker/name/type join, then hands both to the editor container.
 * Save and cancel return to the Workout tab; the unsaved-changes
 * confirm lives in the container. Local DB only.
 */
export default function Screen() {
  const { locale } = useLocale();
  const router = useRouter();
  const params = useLocalSearchParams<{ templateId?: string }>();
  const copy = templatesCopy(createTranslator(locale));
  const [ready, setReady] = useState<{
    existing?: WorkoutTemplate;
    exercises: Exercise[];
  } | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const ownerUserId = await resolveWorkoutTemplateOwner(
        undefined,
        loadLocalSession,
      );
      const [templates, workouts] = await Promise.all([
        getLocalWorkoutTemplateRepository(),
        getLocalWorkoutRepository(),
      ]);
      const [existing, exercises] = await Promise.all([
        params.templateId
          ? templates.get(ownerUserId, params.templateId)
          : Promise.resolve(null),
        workouts.listPickerExercises(ownerUserId),
      ]);
      if (cancelled) return;
      if (params.templateId && !existing) {
        setFailed(true);
        return;
      }
      setReady({ existing: existing ?? undefined, exercises });
    })().catch(() => {
      if (!cancelled) setFailed(true);
    });
    return () => {
      cancelled = true;
    };
  }, [params.templateId]);

  if (failed) {
    return (
      <ScrollView>
        <Text accessibilityRole="alert">{copy.list.loadError}</Text>
      </ScrollView>
    );
  }
  if (!ready) {
    return (
      <ScrollView>
        <Text>{copy.list.loading}</Text>
      </ScrollView>
    );
  }
  return (
    <ScrollView>
      <WorkoutTemplateEditorScreen
        exerciseNamesById={Object.fromEntries(
          ready.exercises.map((exercise) => [exercise.id, exercise.name]),
        )}
        exerciseTypesById={Object.fromEntries(
          ready.exercises.map((exercise) => [
            exercise.id,
            exercise.exerciseType as ExerciseType,
          ]),
        )}
        existing={ready.existing}
        locale={locale}
        onClose={() => router.back()}
        onSaved={() => router.back()}
        pickerExercises={ready.exercises}
      />
    </ScrollView>
  );
}
