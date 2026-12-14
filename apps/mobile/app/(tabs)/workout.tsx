import { ScrollView } from 'react-native';
import { WorkoutScreen } from '../../src/features/workouts';
import { WorkoutTemplatesScreen } from '../../src/features/workout-templates';
import { useLocale } from '../../src/i18n';

/**
 * Workout tab route (thin): Slice 5 active-workout container
 * (agent-020, migration v5) above Slice 6 Quick start — My
 * Templates and Example Templates (agent-021, migration v6) —
 * both sections kept when v5 and v6 integrated on `dev`
 * (sync #18; neither section silently overwritten). Both
 * containers read the local DB only; the templates container
 * resolves the signed-in local-session owner.
 */
export default function Screen() {
  const { locale } = useLocale();
  return (
    <ScrollView>
      <WorkoutScreen locale={locale} />
      <WorkoutTemplatesScreen locale={locale} />
    </ScrollView>
  );
}
