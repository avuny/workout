import { createCachedAsync } from '../../../db/cached-async';
import { getLocalSqlite } from '../../../db/client';
import { createThemeStore, type ThemeStore } from './theme-store';

/**
 * Default store on the migrated local DB (source of truth). A failed
 * open is not cached: the next call retries (see db/cached-async).
 */
export const getLocalThemeStore: () => Promise<ThemeStore> = createCachedAsync(
  async () => {
    const sqlite = await getLocalSqlite();
    return createThemeStore({
      runAsync: (sql, params) => sqlite.runAsync(sql, [...params] as never[]),
      getFirstAsync: (sql, params) =>
        sqlite.getFirstAsync(sql, [...(params ?? [])] as never[]),
    });
  },
);
