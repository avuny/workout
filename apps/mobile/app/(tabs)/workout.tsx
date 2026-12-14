import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView } from 'react-native';
import {
  WorkoutTemplateFinishFlowScreen,
  WorkoutTemplatesScreen,
} from '../../src/features/workout-templates';
import { WorkoutScreen, type WorkoutDetail } from '../../src/features/workouts';
import { useLocale } from '../../src/i18n';

/**
 * Workout tab route (thin): Slice 5 active-workout container
 * (agent-020, migration v5) above Slice 6 Quick start — My
 * Templates and Example Templates (agent-021, migration v6) —
 * both sections kept when v5 and v6 integrated on `dev`
 * (sync #18; neither section silently overwritten). Quick start
 * Create/Edit navigate to the template editor route; Start copies
 * the template into the active workout (container action) and the
 * refresh key remounts the workout section so it shows it; finish
 * mounts the save-as-template / update-template prompt (R2/R4).
 * Both containers read the local DB only.
 */
export default function Screen() {
  const { locale } = useLocale();
  const router = useRouter();
  const [workoutRefresh, setWorkoutRefresh] = useState(0);
  const [templatesRefresh, setTemplatesRefresh] = useState(0);
  const [finished, setFinished] = useState<WorkoutDetail | null>(null);
  return (
    <ScrollView>
      <WorkoutScreen
        key={workoutRefresh}
        locale={locale}
        onFinished={(detail) => setFinished(detail)}
      />
      {finished ? (
        <WorkoutTemplateFinishFlowScreen
          detail={finished}
          key={finished.workout.id}
          locale={locale}
          onDone={() => {
            setFinished(null);
            setTemplatesRefresh((value) => value + 1);
          }}
        />
      ) : null}
      <WorkoutTemplatesScreen
        key={templatesRefresh}
        locale={locale}
        onCreate={() => router.push('/template-editor')}
        onEdit={(templateId) =>
          router.push({
            pathname: '/template-editor',
            params: { templateId },
          })
        }
        onStarted={() => setWorkoutRefresh((value) => value + 1)}
      />
    </ScrollView>
  );
}
