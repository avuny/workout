import { WorkoutScreen } from '../../src/features/workouts';
import { useLocale } from '../../src/i18n';

export default function Screen() {
  const { locale } = useLocale();
  return <WorkoutScreen locale={locale} />;
}
