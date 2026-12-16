import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The contracts package is one folder per module, with a barrel at the root that
 * re-exports each of them, because that is the shape avuny/books uses and the
 * shape a per-module errors/constants/locales layer needs to grow into (#83).
 *
 * Shape rules are the kind that decay silently: a new module lands as a loose
 * file, the root barrel keeps pointing at something that moved, and nothing
 * fails until someone imports it. These checks fail at the moment it happens.
 *
 * Package-level tests live at the root and are the only files allowed there.
 */
const SRC = join(process.cwd(), 'src');

describe('contracts package layout', () => {
  it('reads a src directory with modules in it', () => {
    expect(existsSync(SRC)).toBe(true);
    const modules = readdirSync(SRC).filter((name) => statSync(join(SRC, name)).isDirectory());
    expect(modules.length).toBeGreaterThan(0);
  });

  it('keeps module source inside a module folder', () => {
    const loose = readdirSync(SRC).filter(
      (name) => name.endsWith('.ts') && name !== 'index.ts' && !name.endsWith('.test.ts'),
    );
    expect(loose, 'move the file into src/<module>/index.ts').toEqual([]);
  });

  it('gives every module folder a barrel', () => {
    const missing = readdirSync(SRC)
      .filter((name) => statSync(join(SRC, name)).isDirectory())
      .filter((name) => !existsSync(join(SRC, name, 'index.ts')));
    expect(missing, 'every module folder needs an index.ts').toEqual([]);
  });

  it('re-exports every module from the root barrel, and nothing that is gone', () => {
    const barrel = readFileSync(join(SRC, 'index.ts'), 'utf8');
    const exported = [...barrel.matchAll(/export \* from '\.\/([^']+)'/g)].map((m) => m[1]);
    const modules = readdirSync(SRC).filter((name) => statSync(join(SRC, name)).isDirectory());
    expect([...new Set(exported)].sort()).toEqual(modules.sort());
  });
});
