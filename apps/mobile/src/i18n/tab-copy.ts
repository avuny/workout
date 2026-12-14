import type { Locale } from './locale';

/** Tab titles, en/ar identical keys; read by the tabs layout. */
export const tabTitles: Record<
  Locale,
  {
    profile: string;
    history: string;
    workout: string;
    exercises: string;
    measure: string;
    loading: string;
  }
> = {
  en: {
    profile: 'Profile',
    history: 'History',
    workout: 'Workout',
    exercises: 'Exercises',
    measure: 'Measure',
    loading: 'Loading…',
  },
  ar: {
    profile: 'الملف الشخصي',
    history: 'السجل',
    workout: 'التمرين',
    exercises: 'التمارين',
    measure: 'القياسات',
    loading: 'جارٍ التحميل…',
  },
};
