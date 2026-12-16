import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Module copy lives in `@avuny/workout-contracts`, not in the app, because a
 * user web may come later and it must not re-type the strings (#65 / #83,
 * Khaled's decision 2026-12-16).
 *
 * Two modules have not moved yet, for two different reasons: `workout-templates`
 * is a straight copy move like history's, while `workouts` needs its repository
 * error-code union in contracts first, because its copy is typed against
 * `Record<WorkoutRepositoryErrorCode, string>` and that union lives in the app.
 * This list only shrinks. Move a module, delete its line, and lower the count in
 * the same commit, so the boundary cannot drift back.
 */
const ALLOWLIST = [
  'features/workout-templates/locales',
  'features/workouts/locales',
];
const ALLOWLIST_SIZE = 2;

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
