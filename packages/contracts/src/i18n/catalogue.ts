/**
 * String catalogue shapes (#131).
 *
 * The catalogue is keyed by message id, one file per locale, and English is
 * the source of the key space: `MessageKey` is derived from the English file,
 * so a component asking for a key that does not exist is a compile error
 * rather than a runtime fallback. Arabic is partial by design until Khaled or
 * a translator supplies the copy; a missing Arabic entry falls back to
 * English, and that fallback is named in a test rather than silent.
 *
 * A plural entry is a category map, not an English one/other pair, because
 * Arabic needs zero/one/two/few/many/other. `other` is required and every
 * other category is optional, so an Arabic entry can start as the one form
 * that already exists and gain categories when a translator supplies them,
 * without the shape changing under the callers.
 */

export type CatalogueLocale = 'en' | 'ar';

export type PluralCategory = 'zero' | 'one' | 'two' | 'few' | 'many' | 'other';

export type PluralEntry = { other: string } & Partial<
  Record<Exclude<PluralCategory, 'other'>, string>
>;

export type MessageEntry = string | PluralEntry;
