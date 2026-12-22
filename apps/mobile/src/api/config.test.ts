import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { API_BASE_URL, DEPLOYED_API_URL } from './config';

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

  it('falls back to the deployed Worker, never to localhost', () => {
    // A localhost fallback only works on the developer's own machine: on a
    // phone, or in any `expo start` with no .env, it fails as "Could not reach
    // the server". That is how it presented twice on 15-16 Dec 2026.
    expect(DEPLOYED_API_URL).toBe('https://workout-server.khaledeveloper.workers.dev');
    expect(DEPLOYED_API_URL).not.toMatch(/localhost|127\.0\.0\.1/);
    const source = readFileSync(join(mobileRoot, 'src', 'api', 'config.ts'), 'utf8');
    expect(source).toMatch(/process\.env\.EXPO_PUBLIC_API_URL \?\? DEPLOYED_API_URL/);
  });

  it('no source file reads EXPO_PUBLIC_API_URL through globalThis indirection', () => {
    const offenders = [...sourceFiles(join(mobileRoot, 'src')), ...sourceFiles(join(mobileRoot, 'app')), ...sourceFiles(join(mobileRoot, 'components'))]
      .filter((path) => /globalThis[^;]*EXPO_PUBLIC_API_URL/.test(readFileSync(path, 'utf8')));
    expect(offenders).toEqual([]);
  });

  it('only src/api/config.ts references EXPO_PUBLIC_API_URL or a localhost URL', () => {
    const offenders = [...sourceFiles(join(mobileRoot, 'src')), ...sourceFiles(join(mobileRoot, 'app')), ...sourceFiles(join(mobileRoot, 'components'))]
      .filter((path) => !path.endsWith(join('src', 'api', 'config.ts')))
      .filter((path) => /EXPO_PUBLIC_API_URL|localhost:8787/.test(readFileSync(path, 'utf8')));
    expect(offenders).toEqual([]);
  });
});
