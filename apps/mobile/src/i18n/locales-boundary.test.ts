import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Module copy lives in `@avuny/workout-contracts`, not in the app, because a
 * user web may come later and it must not re-type the strings (#65 / #83,
 * Khaled's decision 2026-12-16).
 *
 * Three modules have not moved yet: their copy types are declared inside the
 * app's view components, so the interface has to move first. This list only
 * shrinks. Move a module, delete its line, and lower the count in the same
 * commit, so the boundary cannot drift back.
 */
const ALLOWLIST = [
  'features/history/locales',
  'features/workout-templates/locales',
  'features/workouts/locales',
];
const ALLOWLIST_SIZE = 3;

const SRC = join(process.cwd(), 'src');

function findLocaleDirs(dir: string, found: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (!statSync(full).isDirectory()) continue;
    if (name === 'locales') {
      // An empty directory is not copy: only count it when there is a module in it.
      if (readdirSync(full).some((f) => f.endsWith('.ts'))) found.push(full.slice(SRC.length + 1));
      continue;
    }
    findLocaleDirs(full, found);
  }
  return found;
}

describe('module copy lives in contracts', () => {
  it('has no locale directory in the app outside the shrinking allowlist', () => {
    expect(findLocaleDirs(SRC).sort()).toEqual([...ALLOWLIST].sort());
  });

  it('the allowlist only shrinks', () => {
    expect(ALLOWLIST.length).toBe(ALLOWLIST_SIZE);
  });
});
