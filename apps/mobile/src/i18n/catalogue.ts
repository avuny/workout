/**
 * String catalogue shapes (#131).
 *
 * Keyed by message id, one file per locale (`catalogue-en.ts`,
 * `catalogue-ar.ts`), English the source of the key space: `MessageKey`
 * is derived from the English file, so asking for a missing key is a
 * compile error rather than a runtime fallback. Arabic is partial by
 * design until Khaled or a translator supplies copy; a missing Arabic
 * entry falls back to English, named in a test rather than silent.
 *
 * A plural entry is a category map, not an English one/other pair,
 * because Arabic needs zero/one/two/few/many/other. `other` is required,
 * the rest optional, so an Arabic entry can start as the one shipped
 * form and gain categories without the shape changing.
 *
 * The catalogue lives in the app, not contracts: this bounded piece was
 * scoped with no shared-contract changes, so the mechanism lands where
 * the locale already lives and a later move to contracts is a file move
 * behind the same `t()` surface. (Module copy pairs that already shipped
 * en/ar in contracts stay there.)
 */
export type PluralCategory = 'zero' | 'one' | 'two' | 'few' | 'many' | 'other';
export type PluralEntry = { other: string } & Partial<
  Record<Exclude<PluralCategory, 'other'>, string>
>;
export type MessageEntry = string | PluralEntry;
