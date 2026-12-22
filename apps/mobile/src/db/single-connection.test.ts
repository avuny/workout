import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

import { stripComments } from '../../components/ui/scan-source';

/**
 * One file, one connection, and a check that says so.
 *
 * `workout.db` was opened in two places - `src/db/sqlite.ts` (cached, the
 * store's handle) and `src/features/onboarding/expo-cache-db.ts` (uncached) -
 * so the cache could issue `BEGIN` while the store held a write transaction.
 * A write transaction is exclusive per file, not per connection, so on a device
 * every write through the store could fail with "cannot start a transaction
 * within a transaction" and then "cannot rollback - no transaction is active",
 * while the unit suite stayed green because it runs against
 * `in-memory-repository.ts`, which has no connections at all (#240).
 *
 * This test is the one that would have caught it, and it runs everywhere: the
 * source is scanned for a second call site, so the rule is structural rather
 * than a convention someone has to remember. The behavioural half - a real file,
 * a held transaction, a write through the cache path - is in
 * `src/features/onboarding/cache-storage.sqlite.test.ts`.
 */

const APP_ROOT = join(__dirname, '..', '..');
const OPEN_CALL = /\bopenDatabase(?:Async|Sync)\s*\(/;

function sources(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry.startsWith('.')) continue;
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) {
      sources(path, out);
    } else if (
      /\.(?:ts|tsx|js|jsx|mjs|cjs)$/.test(entry) &&
      !/\.test\.[tj]sx?$/.test(entry)
    ) {
      out.push(path);
    }
  }
  return out;
}

describe('workout.db is opened in exactly one place', () => {
  const files = sources(APP_ROOT);
  const openers = files
    .filter((path) => OPEN_CALL.test(stripComments(readFileSync(path, 'utf8'))))
    .map((path) => relative(APP_ROOT, path).replace(/\\/g, '/'));

  it('has one call site, and it is the accessor in src/db/sqlite.ts', () => {
    expect(openers).toEqual(['src/db/sqlite.ts']);
  });

  it('scans the app sources rather than passing on an empty list', () => {
    // A scan that walks nothing is green for the wrong reason: prove it saw the
    // accessor and a component, so a broken walk fails here instead of there.
    expect(files.length).toBeGreaterThan(100);
    expect(
      files.map((p) => relative(APP_ROOT, p).replace(/\\/g, '/')),
    ).toContain('src/db/sqlite.ts');
  });

  it('is not satisfied by a cache adapter that opens its own handle', () => {
    // The inversion, kept as a test: the shape that caused #240 must be caught
    // by this scan if it ever comes back.
    const offending =
      "const db = await SQLite.openDatabaseAsync('workout.db');";
    expect(OPEN_CALL.test(offending)).toBe(true);
    expect(OPEN_CALL.test('// we used to call openDatabaseAsync here')).toBe(
      false,
    );
  });
});

/**
 * The transaction path is a connection too, and it was the second one.
 *
 * `atomically` used `withExclusiveTransactionAsync`, which opens a second
 * connection to `workout.db`, runs the transaction on it and closes it when the
 * callback returns. On device that produced a use-after-release on the write
 * path, at the first tap after typing:
 *
 *   [workout] write failed  Error: Call to function
 *   'NativeDatabase.prepareAsync' has been rejected.
 *   Caused by: Cannot use shared object that was already released
 *
 * A statement was still in flight on a connection the transaction had closed.
 * The store runs its transactions on the one connection now, and this test is
 * what keeps it that way: the exclusive API is a second connection under another
 * name, so its presence in `src/` is the defect.
 */
describe('one connection means one connection, transactions included (#240)', () => {
  it('never opens a second connection for a transaction', () => {
    const offenders = [...sources(join(APP_ROOT, 'src')), ...sources(join(APP_ROOT, 'app')), ...sources(join(APP_ROOT, 'components'))]
      .filter((file) => !/\.test\.[tj]sx?$/.test(file))
      .filter((file) =>
        stripComments(readFileSync(file, 'utf8')).includes(
          'withExclusiveTransactionAsync',
        ),
      )
      .map((file) => relative(APP_ROOT, file))
      .sort();
    expect(offenders).toEqual([]);
  });
});
