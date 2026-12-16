import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The schema is one folder per domain with a helper folder, which is the shape
 * avuny/books uses (#83 step 3) and the shape a per-domain table set needs to
 * stay readable as tables are added.
 *
 * Shape rules decay silently, the same way the contracts ones did: a new table
 * lands as a loose file under `src/schema`, the package barrel stops exporting
 * it, and nothing fails until a query needs a table the app cannot import.
 */
const SRC = join(process.cwd(), 'src');
const SCHEMA = join(SRC, 'schema');

describe('db package layout', () => {
  it('reads a schema directory with domains in it', () => {
    expect(existsSync(SCHEMA)).toBe(true);
    const domains = readdirSync(SCHEMA).filter((n) => statSync(join(SCHEMA, n)).isDirectory());
    expect(domains.length).toBeGreaterThan(0);
  });

  it('keeps table modules inside a domain folder', () => {
    const loose = readdirSync(SCHEMA).filter(
      (n) => n.endsWith('.ts') && !n.endsWith('.test.ts'),
    );
    expect(loose, 'move the file into src/schema/<domain>/').toEqual([]);
  });

  it('exports every table module from the package barrel', () => {
    const barrel = readFileSync(join(SRC, 'index.ts'), 'utf8');
    const exported = [...barrel.matchAll(/export \* from '\.\/schema\/([^']+)'/g)].map((m) => m[1]);
    const onDisk: string[] = [];
    for (const domain of readdirSync(SCHEMA)) {
      const dir = join(SCHEMA, domain);
      if (!statSync(dir).isDirectory()) continue;
      for (const file of readdirSync(dir)) {
        if (!file.endsWith('.ts') || file.endsWith('.test.ts')) continue;
        onDisk.push(`${domain}/${file.replace(/\.ts$/, '')}`);
      }
    }
    expect([...new Set(exported)].sort()).toEqual(onDisk.sort());
  });

  it('points every barrel export at a file that exists', () => {
    const barrel = readFileSync(join(SRC, 'index.ts'), 'utf8');
    const missing = [...barrel.matchAll(/export \* from '\.\/([^']+)'/g)]
      .map((m) => m[1])
      .filter((rel) => !existsSync(join(SRC, `${rel}.ts`)) && !existsSync(join(SRC, rel, 'index.ts')));
    expect(missing, 'a barrel export points at nothing').toEqual([]);
  });
});
