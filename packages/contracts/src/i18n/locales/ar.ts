import type { MessageEntry } from '../catalogue';
import type { MessageKey } from './en';

/**
 * Arabic catalogue (#131), partial on purpose.
 *
 * No Arabic copy is invented here: the entries below are the Arabic strings
 * that already shipped in the app (tab titles, loading, template counts),
 * carried across unchanged. Every other key has no Arabic entry yet and
 * falls back to English until Khaled or a translator supplies it. A key
 * present here but not in `en.ts` is a compile error, because the record is
 * keyed by `MessageKey`.
 */
export const ar: Partial<Record<MessageKey, MessageEntry>> = {
  'common.loading': 'جارٍ التحميل…',

  'tabs.profile': 'الملف الشخصي',
  'tabs.history': 'السجل',
  'tabs.workout': 'التمرين',
  'tabs.exercises': 'التمارين',
  'tabs.measure': 'القياسات',

  'templates.exerciseCount': { other: '{count} تمرين' },
  'templates.setCount': { other: '{count} مجموعة' },
};
