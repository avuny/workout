import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView } from 'react-native';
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
import { useTopInsetPadding } from '../components/ui/screen-inset';
import { Text } from '../components/ui/text';
import { useTheme } from '../components/ui/theme';

/**
 * Template editor route (thin, spec R1): loads the template being
 * edited (if any) and the local exercise catalog rows for the
 * picker/name/type join, then hands both to the editor container.
 * Save and cancel return to the Workout tab; the unsaved-changes
 * confirm lives in the container. Local DB only.
 *
 * The route sits outside the tabs group, so no navigator scene paints
 * behind it: the shell here owns the theme background and the top
 * safe-area inset in every state (#220). Without them the dark scheme
 * showed the platform light sheet and the first field sat under the
 * status bar, even after the editor view itself was styled (#218).
 */
export default function Screen() {
  const { locale } = useLocale();
  const router = useRouter();
  const params = useLocalSearchParams<{ templateId?: string }>();
  const copy = templatesCopy(createTranslator(locale));
  const theme = useTheme();
  const topPadding = useTopInsetPadding();
  // The editor view pads itself by spacing.lg; the shell contributes the
  // rest of the inset-plus-xl top clearance the auth screens take whole.
  // keyboardShouldPersistTaps="handled": the same rule #268 put on the session
  // screen and the picker. This screen has a title field at the top and every
  // control that matters below it - Add exercise, Save, Cancel - so with the
  // default ("never") the first tap after typing a title is swallowed by the
  // keyboard dismissing itself. The capture harness hit exactly that: "Add
  // exercise did not open the picker (attempt 1)" (#241, run 50594346329).
  const shell = {
    style: { flex: 1, backgroundColor: theme.color.background },
    contentContainerStyle: {
      paddingTop: topPadding.paddingTop - theme.spacing.lg,
    },
    keyboardShouldPersistTaps: 'handled',
  } as const;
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
      <ScrollView {...shell}>
        <Text
          accessibilityRole="alert"
          tone="danger"
          style={{ padding: theme.spacing.lg }}
        >
          {copy.list.loadError}
        </Text>
      </ScrollView>
    );
  }
  if (!ready) {
    return (
      <ScrollView {...shell}>
        <Text tone="muted" style={{ padding: theme.spacing.lg }}>
          {copy.list.loading}
        </Text>
      </ScrollView>
    );
  }
  return (
    <ScrollView {...shell}>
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
