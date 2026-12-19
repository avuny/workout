import { describe, expect, it } from 'vitest';
import { createThemeStore } from './theme-store';

/**
 * The theme choice lives in the same device-level table as the locale
 * and the weight unit (#246), so it follows the same rules: one key,
 * upserted, and an unreadable value reads as "unset" rather than as a
 * scheme.
 */
function fakeDb(rows: Record<string, string>) {
  const writes: { sql: string; params: readonly unknown[] }[] = [];
  return {
    writes,
    db: {
      async runAsync(sql: string, params: readonly unknown[]) {
        writes.push({ sql, params });
      },
      async getFirstAsync<T>(sql: string): Promise<T | null> {
        const key = /key = '([^']+)'/.exec(sql)?.[1];
        const value = key ? rows[key] : undefined;
        return value === undefined ? null : ({ value } as T);
      },
    },
  };
}

describe('theme store', () => {
  it('reads a stored mode and treats anything else as unset', async () => {
    expect(await createThemeStore(fakeDb({ theme: 'dark' }).db).getStoredMode()).toBe(
      'dark',
    );
    expect(
      await createThemeStore(fakeDb({ theme: 'purple' }).db).getStoredMode(),
    ).toBeNull();
    expect(await createThemeStore(fakeDb({}).db).getStoredMode()).toBeNull();
  });

  it('writes the theme key with an upsert', async () => {
    const { db, writes } = fakeDb({});
    await createThemeStore(db).setStoredMode('light');
    expect(writes).toHaveLength(1);
    expect(writes[0]!.sql).toContain("VALUES ('theme', ?)");
    expect(writes[0]!.sql).toContain('ON CONFLICT');
    expect(writes[0]!.params).toEqual(['light']);
  });
});
