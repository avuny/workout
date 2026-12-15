import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { API_BASE_URL } from './config';

const mobileRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

describe('API base URL config (Metro env inlining guard)', () => {
  it('exports a non-empty base URL', () => {
    expect(API_BASE_URL).toMatch(/^https?:\/\//);
  });

  it('no source file reads EXPO_PUBLIC_API_URL through globalThis indirection', () => {
    const offenders = [...sourceFiles(join(mobileRoot, 'src')), ...sourceFiles(join(mobileRoot, 'app'))]
      .filter((path) => /globalThis[^;]*EXPO_PUBLIC_API_URL/.test(readFileSync(path, 'utf8')));
    expect(offenders).toEqual([]);
  });

  it('only src/api/config.ts references EXPO_PUBLIC_API_URL or the localhost fallback', () => {
    const offenders = [...sourceFiles(join(mobileRoot, 'src')), ...sourceFiles(join(mobileRoot, 'app'))]
      .filter((path) => !path.endsWith(join('src', 'api', 'config.ts')))
      .filter((path) => /EXPO_PUBLIC_API_URL|localhost:8787/.test(readFileSync(path, 'utf8')));
    expect(offenders).toEqual([]);
  });
});
