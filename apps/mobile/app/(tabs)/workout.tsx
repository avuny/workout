import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView } from 'react-native';
import { WorkoutHistorySwitch } from '../../src/features/app-shell';
import { HistoryScreen } from '../../src/features/history';
import {
  WorkoutTemplateFinishFlowScreen,
  WorkoutTemplatesScreen,
} from '../../src/features/workout-templates';
import { WorkoutScreen, type WorkoutDetail } from '../../src/features/workouts';
import { useLocale, useTranslation } from '../../src/i18n';

/**
 * Workout tab route (thin). Two segments (issue 153): the workout, and the history
 * that used to be a tab of its own.
 *
 * Workout segment: Slice 5 active-workout container (agent-020, migration v5)
 * above Slice 6 Quick start — My Templates and Example Templates (agent-021,
 * migration v6) — both sections kept when v5 and v6 integrated on `dev`
 * (sync #18; neither section silently overwritten). Quick start Create/Edit
 * navigate to the template editor route; Start copies the template into the
 * active workout (container action) and the refresh key remounts the workout
 * section so it shows it; finish mounts the save-as-template / update-template
 * prompt (R2/R4). Both containers read the local DB only.
 *
 * Copy comes from the string catalogue (#131), not from a local map: `tabs.*`
 * are the same keys the bar reads, so a tab title and its segment label cannot
 * drift apart.
 *
 * History segment: the same HistoryScreen the History route renders. The route
 * file stays, so a deep link still resolves; nothing navigates to it any more.
 * The scroll view belongs to the workout segment rather than the screen, so
 * History's own list is not nested in a second scroller.
 */
export default function Screen() {
  const { locale } = useLocale();
  const router = useRouter();
  const [workoutRefresh, setWorkoutRefresh] = useState(0);
  const [templatesRefresh, setTemplatesRefresh] = useState(0);
  const [finished, setFinished] = useState<WorkoutDetail | null>(null);
  const t = useTranslation();
  return (
    <WorkoutHistorySwitch
      labels={{ workout: t('tabs.workout'), history: t('tabs.history') }}
      workout={
        // The session's own scroller sets this too, but this is the container
        // that actually hosts the session, and it was the one with the default
        // "never" (#267): the first tap after typing was consumed by the
        // keyboard dismissing, so `Complete set` and `Add set` did nothing.
        <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled">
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
      }
      history={<HistoryScreen locale={locale} />}
    />
  );
}
