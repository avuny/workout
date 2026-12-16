export type {
  CatalogueLocale,
  MessageEntry,
  PluralCategory,
  PluralEntry,
} from './catalogue';
export { en as messagesEn, type MessageKey } from './locales/en';
export { ar as messagesAr } from './locales/ar';
export {
  createTranslator,
  fallbackKeys,
  translate,
  type MessageParams,
  type Translator,
} from './translate';
