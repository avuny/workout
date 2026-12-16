import { execFileSync } from 'node:child_process';
import { readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * #83: the barrel is the package's entire public surface. A module folder that
 * is missing from it is a module nobody can import, and a line left behind after
 * a rename points at nothing. Neither shows up in a diff that touches one
 * module, so this asserts the generated file rather than reviewing it.
 *
 * The rule itself lives in `scripts/generate-barrel.mjs` and is exercised here
 * through its exit status, so the test and the command that fixes the file
 * cannot drift apart.
 */
const packageRoot = dirname(dirname(fileURLToPath(import.meta.url)));

describe('contracts barrel', () => {
  it('src/index.ts matches the module folders in src/', () => {
    expect(() =>
      execFileSync('node', ['scripts/generate-barrel.mjs', '--check'], {
        cwd: packageRoot,
        stdio: 'pipe',
      }),
    ).not.toThrow();
  });

  it('sees every module folder, not an empty list', () => {
    const folders = readdirSync(join(packageRoot, 'src')).filter((name) =>
      statSync(join(packageRoot, 'src', name)).isDirectory(),
    );
    expect(folders.length).toBeGreaterThan(5);
    expect(folders).toContain('workout-template');
    expect(folders).toContain('history');
  });
});
