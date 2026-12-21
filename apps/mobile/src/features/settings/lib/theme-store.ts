import { isThemeMode, type ThemeMode } from './theme-mode';

/**
 * Stored theme choice in the device-level `local_settings` table, the
 * same table the locale choice and the weight unit use (migration
 * v5). Local-only, never synced: a scheme is a property of the device
 * someone is looking at, not of their account.
 */
export interface ThemeSettingsDb {
  runAsync(sql: string, params: readonly unknown[]): Promise<unknown>;
  getFirstAsync<T>(sql: string, params?: readonly unknown[]): Promise<T | null>;
}

export interface ThemeStore {
  /** Stored choice, or null when unset or invalid (caller falls back). */
  getStoredMode(): Promise<ThemeMode | null>;
  setStoredMode(mode: ThemeMode): Promise<void>;
}

export function createThemeStore(db: ThemeSettingsDb): ThemeStore {
  return {
    async getStoredMode() {
      const row = await db.getFirstAsync<{ value: string }>(
        "SELECT value FROM local_settings WHERE key = 'theme';",
      );
      return isThemeMode(row?.value) ? row.value : null;
    },
    async setStoredMode(mode) {
      await db.runAsync(
        `INSERT INTO local_settings (key, value) VALUES ('theme', ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value;`,
        [mode],
      );
    },
  };
}
