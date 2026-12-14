import { createCachedAsync } from '../db/cached-async';
import { getLocalSqlite } from '../db/client';
import { createLocaleStore, type LocaleStore } from './locale-store';

/**
 * Default store on the migrated local DB (source of truth). A failed
 * open is not cached: the next call retries (see db/cached-async).
 */
export const getLocalLocaleStore: () => Promise<LocaleStore> =
  createCachedAsync(async () => {
    const sqlite = await getLocalSqlite();
    return createLocaleStore({
      runAsync: (sql, params) => sqlite.runAsync(sql, [...params] as never[]),
      getFirstAsync: (sql, params) =>
        sqlite.getFirstAsync(sql, [...(params ?? [])] as never[]),
    });
  });
