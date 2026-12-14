import { getLocalSqlite } from '../db/client';
import { createLocaleStore, type LocaleStore } from './locale-store';

let cached: Promise<LocaleStore> | null = null;

/** Default store on the migrated local DB (source of truth). */
export function getLocalLocaleStore(): Promise<LocaleStore> {
  cached ??= (async () => {
    const sqlite = await getLocalSqlite();
    return createLocaleStore({
      runAsync: (sql, params) => sqlite.runAsync(sql, [...params] as never[]),
      getFirstAsync: (sql, params) =>
        sqlite.getFirstAsync(sql, [...(params ?? [])] as never[]),
    });
  })();
  return cached;
}
