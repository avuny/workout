import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { APP_VERSION } from './version';

/**
 * One version, pinned in two places that must not drift (#246). The
 * About row shows what is in `package.json`, and `app.json` carries no
 * version at all, so `package.json` is the only source this app has.
 */
describe('app version', () => {
  it('matches package.json', () => {
    const pkg = JSON.parse(
      readFileSync(join(__dirname, '../../../../package.json'), 'utf8'),
    ) as { version: string };
    expect(APP_VERSION).toBe(pkg.version);
  });
});
