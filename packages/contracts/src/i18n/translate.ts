import type {
  CatalogueLocale,
  MessageEntry,
  PluralCategory,
} from './catalogue';
import { ar } from './locales/ar';
import { en, type MessageKey } from './locales/en';

/**
 * The translation function (#131).
 *
 * `translate(locale, key, params)` and the bound `t` from
 * `createTranslator(locale)` resolve a key in the requested locale and fall
 * back to English when that locale has no entry. The fallback is the honest
 * state until Arabic copy lands, and `fallbackKeys` makes its size a number
 * a test can name instead of a silence.
 *
 * Params are typed from the English literal: an entry with `{step}` and
 * `{total}` placeholders requires exactly those params at the call site, and
 * a plural entry requires `{count}`. A missing placeholder at runtime throws
 * naming the key, rather than rendering a raw `{placeholder}` to a user.
 */

type EntryText<Entry> = Entry extends string
  ? Entry
  : Entry extends { other: infer Other }
    ? Other
    : never;

type PlaceholderNames<Text> =
  Text extends `${string}{${infer Name}}${infer Rest}`
    ? Name | PlaceholderNames<Rest>
    : never;

export type MessageParams<Key extends MessageKey> = {
  [Name in PlaceholderNames<EntryText<(typeof en)[Key]>>]: string | number;
};

type ParamsArg<Key extends MessageKey> =
  PlaceholderNames<EntryText<(typeof en)[Key]>> extends never
    ? [params?: Record<string, string | number>]
    : [params: MessageParams<Key>];

const catalogues: Record<
  CatalogueLocale,
  Partial<Record<MessageKey, MessageEntry>>
> = {
  en,
  ar,
};

function entryText(
  locale: CatalogueLocale,
  entry: MessageEntry,
  params: Record<string, string | number>,
  key: MessageKey,
): string {
  if (typeof entry === 'string') return entry;
  const count = params.count;
  if (typeof count !== 'number') {
    throw new Error(`plural message "${key}" needs a numeric count param`);
  }
  const category = new Intl.PluralRules(locale === 'ar' ? 'ar' : 'en').select(
    count,
  ) as PluralCategory;
  return entry[category] ?? entry.other;
}

function interpolate(
  text: string,
  params: Record<string, string | number>,
  key: MessageKey,
): string {
  return text.replace(/\{(\w+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`message "${key}" is missing the {${name}} param`);
    }
    return String(value);
  });
}

export function translate<Key extends MessageKey>(
  locale: CatalogueLocale,
  key: Key,
  ...args: ParamsArg<Key>
): string {
  const params = (args[0] ?? {}) as Record<string, string | number>;
  const entry = catalogues[locale][key] ?? en[key];
  if (entry === undefined) {
    throw new Error(`unknown message key "${key}"`);
  }
  const resolvedLocale = catalogues[locale][key] ? locale : 'en';
  return interpolate(
    entryText(resolvedLocale, entry, params, key),
    params,
    key,
  );
}

export type Translator = <Key extends MessageKey>(
  key: Key,
  ...args: ParamsArg<Key>
) => string;

export function createTranslator(locale: CatalogueLocale): Translator {
  return (key, ...args) => translate(locale, key, ...args);
}

/**
 * Keys with no entry in `locale`, which therefore render in English. The
 * count is the size of the untranslated gap, stated rather than silent.
 */
export function fallbackKeys(locale: CatalogueLocale): MessageKey[] {
  return (Object.keys(en) as MessageKey[]).filter(
    (key) => catalogues[locale][key] === undefined,
  );
}
