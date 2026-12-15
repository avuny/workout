import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * The migrations journal has to describe the SQL files exactly, or
 * `drizzle-kit migrate` either re-applies something already applied or skips
 * something new. Both are silent failures against a real database, so the
 * guarantee is a test rather than a README line.
 *
 * The nine files that predate the journal were baselined from their commit
 * order, not by re-running them (see migrations/BASELINE.md).
 */
// Resolved from this file rather than the cwd, so the check reads the same
// directory whatever it is run from.
const migrationsUrl = new URL('../migrations/', import.meta.url);
const journal = JSON.parse(readFileSync(new URL('meta/_journal.json', migrationsUrl), 'utf8')) as {
  version: string;
  dialect: string;
  entries: { idx: number; version: string; when: number; tag: string; breakpoints: boolean }[];
};

const files = readdirSync(migrationsUrl)
  .filter((f) => f.endsWith('.sql'))
  .sort()
  .map((f) => f.replace(/\.sql$/, ''));

describe('migrations journal', () => {
  it('is a drizzle postgresql journal', () => {
    expect(journal.version).toBe('7');
    expect(journal.dialect).toBe('postgresql');
  });

  it('has one entry per migration file, in file order', () => {
    expect(journal.entries.map((e) => e.tag)).toEqual(files);
  });

  it('numbers entries from zero without gaps', () => {
    expect(journal.entries.map((e) => e.idx)).toEqual(files.map((_, i) => i));
  });

  it('carries a positive timestamp for every entry', () => {
    for (const entry of journal.entries) {
      expect(entry.when, entry.tag).toBeGreaterThan(0);
    }
  });
});
