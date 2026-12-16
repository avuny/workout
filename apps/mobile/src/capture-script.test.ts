import { execFileSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The capture script is where two real failures came from, so it gets a harness
 * rather than a code read. A stub `adb` on PATH reproduces the trap that broke
 * the second run: `adb shell` forwards its stdin to the device, so a loop that
 * reads the screen list from stdin loses every line after the first command and
 * captures exactly one screen per cell while reporting success.
 */
const REPO = join(__dirname, '../../..');

function stubAdb(dir: string): void {
  const path = join(dir, 'adb');
  writeFileSync(
    path,
    `#!/usr/bin/env bash
case "$*" in
  *getprop*) echo 1 ;;
  *screencap*) printf '\\x89PNG\\r\\n\\x1a\\n'; head -c 2048 /dev/zero ;;
  # Every other call eats stdin, the way a real adb shell does.
  *) cat > /dev/null 2>&1 || true ;;
esac
`,
  );
  chmodSync(path, 0o755);
}

function run(locale: string, scheme: string): string[] {
  const work = mkdtempSync(join(tmpdir(), 'captures-'));
  const bin = join(work, 'bin');
  const out = join(work, 'out');
  mkdirSync(bin);
  mkdirSync(out);
  stubAdb(bin);
  execFileSync('bash', ['scripts/capture-screens.sh', locale, scheme], {
    cwd: REPO,
    env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, OUT_DIR: out, CAPTURE_SETTLE_SECONDS: '0' },
    stdio: 'pipe',
  });
  return readdirSync(out).sort();
}

describe('the capture script captures every screen it lists', () => {
  it('produces one file per pre-auth screen, not one per cell', () => {
    const files = run('en', 'light');
    expect(files.length).toBe(4);
    expect(files).toEqual([
      'forgot-password-en-light.png',
      'sign-in-en-light.png',
      'sign-up-en-light.png',
      'verify-email-en-light.png',
    ]);
  });
});
