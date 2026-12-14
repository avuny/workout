/**
 * The five tabs, in order, with their labels and icons (#25, P1-S4-T1).
 *
 * Kept as data so the tab bar and its test read from one source. Five is the
 * recorded count: workout templates live inside the Workout tab and the routine
 * programme may later earn a tab by replacing one of these, never by adding a
 * sixth (Khaled, 12 Dec 2026, docs/modules/app-shell/spec.md).
 */
export type TabName = 'profile' | 'history' | 'workout' | 'exercises' | 'measure';

export type TabDefinition = {
  name: TabName;
  title: string;
  /** Ionicons glyph name, rendered in the active/inactive tint. */
  icon: string;
};

export const ACTIVE_TINT = '#111827';
export const INACTIVE_TINT = '#6B7280';

export const TABS: readonly TabDefinition[] = [
  { name: 'profile', title: 'Profile', icon: 'person-outline' },
  { name: 'history', title: 'History', icon: 'time-outline' },
  { name: 'workout', title: 'Workout', icon: 'barbell-outline' },
  { name: 'exercises', title: 'Exercises', icon: 'list-outline' },
  { name: 'measure', title: 'Measure', icon: 'analytics-outline' },
];
