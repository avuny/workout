import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { applyLocalMigrations } from '../db/migrations';
import { resolveLocale } from './locale';
import { createLocaleStore, type LocaleSettingsDb } from './locale-store';
import { fallbackKeys, translate } from '@avuny/workout-contracts';

describe('resolveLocale (#18 7682396271)', () => {
  it('stored choice wins over device locale', () => {
    expect(resolveLocale('ar', 'en-US')).toBe('ar');
    expect(resolveLocale('en', 'ar-EG')).toBe('en');
  });

  it('falls back to device locale, ar* -> ar, otherwise en', () => {
    expect(resolveLocale(null, 'ar-EG')).toBe('ar');
    expect(resolveLocale(undefined, 'ar')).toBe('ar');
    expect(resolveLocale(null, 'en-GB')).toBe('en');
    expect(resolveLocale(null, 'fr-FR')).toBe('en');
    expect(resolveLocale(null, null)).toBe('en');
  });

  it('invalid stored values fall back the same way', () => {
    expect(resolveLocale('fr', 'ar-EG')).toBe('ar');
    expect(resolveLocale('', 'en-US')).toBe('en');
  });

  it('tab titles resolve from the catalogue in both locales (#131)', () => {
    expect(translate('en', 'tabs.workout')).toBe('Workout');
    expect(translate('ar', 'tabs.workout')).toBe('التمرين');
    expect(fallbackKeys('ar')).not.toContain('tabs.workout');
  });
});

function adapter(db: InstanceType<typeof DatabaseSync>): LocaleSettingsDb & {
  execAsync(sql: string): Promise<void>;
  getFirstAsync<T>(sql: string, params?: readonly unknown[]): Promise<T | null>;
} {
  return {
    async execAsync(sql) {
      db.exec(sql);
    },
    async runAsync(sql, params) {
      return db.prepare(sql).run(...(params as never[]));
    },
    async getFirstAsync<T>(sql: string, params: readonly unknown[] = []) {
      return (
        (db.prepare(sql).get(...(params as never[])) as T | undefined) ?? null
      );
    },
  };
}

describe('locale store on real SQLite (v5 local_settings)', () => {
  it('round-trips the stored choice and ignores invalid rows', async () => {
    const db = new DatabaseSync(':memory:');
    // v5 foreign keys reference the v4 `exercises` table (PR #31);
    // seed its shape as the acceptance scenario does.
    db.exec(
      `CREATE TABLE IF NOT EXISTS exercises (
         id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL,
         equipment TEXT NOT NULL, primary_muscle TEXT NOT NULL,
         secondary_muscles TEXT NOT NULL DEFAULT '[]',
         exercise_type TEXT NOT NULL, asset_url TEXT,
         is_custom INTEGER NOT NULL DEFAULT 0, owner_user_id TEXT,
         created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
         deleted_at TEXT, catalog_version INTEGER NOT NULL DEFAULT 0
       );`,
    );
    expect(await applyLocalMigrations(adapter(db))).toBe(9);
    const store = createLocaleStore(adapter(db));

    expect(await store.getStoredLocale()).toBeNull();
    await store.setStoredLocale('ar');
    expect(await store.getStoredLocale()).toBe('ar');
    await store.setStoredLocale('en');
    expect(await store.getStoredLocale()).toBe('en');

    db.exec("UPDATE local_settings SET value = 'fr' WHERE key = 'locale';");
    expect(await store.getStoredLocale()).toBeNull();
    db.close();
  });
});
