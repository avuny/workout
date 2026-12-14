import { isLocale, type Locale } from './locale';

/**
 * Stored locale choice in the device-level `local_settings` table
 * (migration v5, same table as the Slice 5 `weight-unit` setting).
 * Local-only, never synced. The table arrives with v5 in merge
 * order; nothing here creates it ad hoc.
 */
export interface LocaleSettingsDb {
  runAsync(sql: string, params: readonly unknown[]): Promise<unknown>;
  getFirstAsync<T>(sql: string, params?: readonly unknown[]): Promise<T | null>;
}

export interface LocaleStore {
  /** Stored choice, or null when unset/invalid (caller falls back). */
  getStoredLocale(): Promise<Locale | null>;
  setStoredLocale(locale: Locale): Promise<void>;
}

export function createLocaleStore(db: LocaleSettingsDb): LocaleStore {
  return {
    async getStoredLocale() {
      const row = await db.getFirstAsync<{ value: string }>(
        "SELECT value FROM local_settings WHERE key = 'locale';",
      );
      return isLocale(row?.value) ? row.value : null;
    },
    async setStoredLocale(locale) {
      await db.runAsync(
        `INSERT INTO local_settings (key, value) VALUES ('locale', ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value;`,
        [locale],
      );
    },
  };
}
