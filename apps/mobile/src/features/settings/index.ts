/**
 * Settings (#246): the screen behind the Profile tab's gear.
 *
 * Only preferences the app already honours are here. Language, Units
 * (weight) and Theme are stored in the device-level `local_settings`
 * table; Getting Started replays the onboarding the app already has.
 */
export { default as SettingsScreen } from './screens/settings-screen';
export { default as LanguageScreen } from './screens/language-screen';
export { default as UnitsScreen } from './screens/units-screen';
export { default as ThemeScreen } from './screens/theme-screen';
export { APP_VERSION } from './lib/version';
export { SettingsThemeProvider } from './lib/theme-provider';
