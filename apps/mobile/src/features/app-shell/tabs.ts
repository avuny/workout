/**
 * The tab bar: three tabs, in order (issue 153, Khaled 17 Dec 2026).
 *
 * It was five. History lost its tab and became the second segment of a control
 * inside the Workout tab, and Measure came out of the bar for now - both
 * reversible in one line, which is why neither screen file was deleted. The
 * route files stay in the tree, so a deep link to either still resolves; what
 * changed is that nothing in the app navigates to them.
 *
 * Kept as data so the bar and its test read from one source. Titles are
 * not data here: the layout renders `t('tabs.<name>')` from the string
 * catalogue (#131), so an English `title` field would be dead copy.
 * Three is the recorded count: templates and routines live inside the Workout tab and may
 * never earn a tab of their own.
 */
export type TabName = 'profile' | 'exercises' | 'workout';

export type TabDefinition = {
  name: TabName;
  /** Ionicons glyph name, rendered in the active/inactive tint. */
  icon: string;
};

export const ACTIVE_TINT = '#111827';
export const INACTIVE_TINT = '#6B7280';

export const TABS: readonly TabDefinition[] = [
  { name: 'profile', icon: 'person-outline' },
  { name: 'exercises', icon: 'list-outline' },
  { name: 'workout', icon: 'barbell-outline' },
];
