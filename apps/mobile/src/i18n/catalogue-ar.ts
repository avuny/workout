import type { MessageEntry } from './catalogue';
import type { MessageKey } from './catalogue-en';

/**
 * Arabic catalogue (#131), partial on purpose.
 *
 * No Arabic copy is invented here: these are the Arabic strings that
 * already shipped (tab titles, loading), carried across unchanged from
 * `tab-copy.ts`. Every other key falls back to English until Khaled or
 * a translator supplies it. A key here that is not in the English
 * catalogue is a compile error, because the record is keyed by
 * `MessageKey`.
 */
export const ar: Partial<Record<MessageKey, MessageEntry>> = {
  'common.loading': 'جارٍ التحميل…',
  'tabs.profile': 'الملف الشخصي',
  'tabs.history': 'السجل',
  'tabs.workout': 'التمرين',
  'tabs.exercises': 'التمارين',
  'tabs.measure': 'القياسات',
};
