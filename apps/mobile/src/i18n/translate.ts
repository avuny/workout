import type { MessageEntry, PluralCategory } from './catalogue';
import { ar } from './catalogue-ar';
import { en, type MessageKey } from './catalogue-en';
import type { Locale } from './locale';

/**
 * The translation function (#131).
 *
 * `translate(locale, key, params)` and the bound `t` from
 * `createTranslator(locale)` resolve a key in the requested locale and
 * fall back to English when that locale has no entry. The fallback is
 * the honest state until Arabic copy lands, and `fallbackKeys` makes
 * its size a number a test can name instead of a silence.
 *
 * Params are typed from the English literal: `{step}`/`{total}` require
 * exactly those params, a plural entry requires `{count}`. A missing
 * placeholder at runtime throws naming the key rather than rendering a
 * raw `{placeholder}` to a user. An empty-string entry counts as
 * present (agent-021's note on #138): only `undefined` falls back.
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
    ? [params?: Record<string, never>]
    : [params: MessageParams<Key>];

const catalogues: Record<Locale, Partial<Record<MessageKey, MessageEntry>>> = {
  en,
  ar,
};

/**
 * CLDR cardinal plural category for the two locales the app ships.
 *
 * Deliberately not `Intl.PluralRules`: Hermes does not provide it, so
 * `new Intl.PluralRules(locale)` threw `Cannot read property
 * 'prototype' of undefined` on device rendering the first plural entry
 * (TemplateRow on PR #181, logcat in comment 7825959041), while Node
 * provided it and every unit test passed. The rules below are the CLDR
 * cardinal rules for `en` and `ar`; a third locale adds its rule here
 * rather than reaching for `Intl` again.
 */
function pluralCategory(locale: Locale, count: number): PluralCategory {
  if (locale === 'ar') {
    if (count === 0) return 'zero';
    if (count === 1) return 'one';
    if (count === 2) return 'two';
    const mod100 = count % 100;
    if (Number.isInteger(count) && mod100 >= 3 && mod100 <= 10) return 'few';
    if (Number.isInteger(count) && mod100 >= 11 && mod100 <= 99) return 'many';
    return 'other';
  }
  return count === 1 ? 'one' : 'other';
}

function entryText(
  locale: Locale,
  entry: MessageEntry,
  params: Record<string, string | number>,
  key: MessageKey,
): string {
  if (typeof entry === 'string') return entry;
  const count = params.count;
  if (typeof count !== 'number') {
    throw new Error(`plural message "${key}" needs a numeric count param`);
  }
  return entry[pluralCategory(locale, count)] ?? entry.other;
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
  locale: Locale,
  key: Key,
  ...args: ParamsArg<Key>
): string {
  const params = (args[0] ?? {}) as Record<string, string | number>;
  const local = catalogues[locale][key];
  const entry = local ?? en[key];
  if (entry === undefined) throw new Error(`unknown message key "${key}"`);
  return interpolate(entryText(local !== undefined ? locale : 'en', entry, params, key), params, key);
}

export type Translator = <Key extends MessageKey>(
  key: Key,
  ...args: ParamsArg<Key>
) => string;

export function createTranslator(locale: Locale): Translator {
  return (key, ...args) => translate(locale, key, ...args);
}

/** Keys with no entry in `locale`, which therefore render in English. */
export function fallbackKeys(locale: Locale): MessageKey[] {
  return (Object.keys(en) as MessageKey[]).filter(
    (key) => catalogues[locale][key] === undefined,
  );
}
