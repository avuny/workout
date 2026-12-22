import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Module copy lives in `@avuny/workout-contracts`, not in the app, because a
 * user web may come later and it must not re-type the strings (#65 / #83,
 * Khaled's decision 2026-12-16).
 *
 * Every module has moved, so the allowlist is empty and the count is zero:
 * `workouts` went once its error-code union reached contracts, and
 * `workout-templates` was the last, with its copy shapes alongside it. An
 * allowlist of zero is the point of this test now: any new locale directory in
 * the app fails it, and there is no line left to grow.
 */
const ALLOWLIST: string[] = [];
const ALLOWLIST_SIZE = 0;

const SRC = join(process.cwd(), 'src');
const ROOTS = [SRC, join(process.cwd(), 'app'), join(process.cwd(), 'components')];

function findLocaleDirs(dir: string, found: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (!statSync(full).isDirectory()) continue;
    if (name === 'locales') {
      // An empty directory is not copy: only count it when there is a module in it.
      if (readdirSync(full).some((f) => f.endsWith('.ts'))) found.push(full.slice(process.cwd().length + 1));
      continue;
    }
    findLocaleDirs(full, found);
  }
  return found;
}

describe('module copy lives in contracts', () => {
  it('has no locale directory in the app outside the shrinking allowlist', () => {
    expect(ROOTS.flatMap((root) => findLocaleDirs(root)).sort()).toEqual([...ALLOWLIST].sort());
  });

  it('the allowlist only shrinks', () => {
    expect(ALLOWLIST.length).toBe(ALLOWLIST_SIZE);
  });
});
