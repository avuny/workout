import { execFileSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The capture script is where the real failures came from, so it gets a harness
 * rather than a code read.
 *
 * Two traps are reproduced here. First, `adb shell` forwards its stdin to the
 * device, so a loop reading the screen list from stdin captures exactly one
 * screen per cell and reports success. Second, and worse: the script used to
 * launch a deep link with its output discarded and never installed the APK at
 * all, so every capture was the emulator's launcher and the gate went green on
 * sixteen correct filenames (#74). The assertions below fail if the install
 * disappears, if a launch error is swallowed, or if the app is not the resumed
 * activity.
 */
const REPO = join(__dirname, '../../..');

type StubOptions = {
  foreground?: string;
  startError?: boolean;
  installFails?: boolean;
};

function stubAdb(dir: string, options: StubOptions = {}): string {
  const path = join(dir, 'adb');
  const marker = join(dir, 'installed.marker');
  const foreground =
    options.foreground ?? 'com.avuny.workout/.MainActivity';
  writeFileSync(
    path,
    `#!/usr/bin/env bash
case "$*" in
  *install*) ${options.installFails ? 'echo "Failure [INSTALL_FAILED_INVALID_APK]" >&2; exit 1' : `touch '${marker}'; echo Success`} ;;
  *"am start"*) ${options.startError ? 'echo "Error: Activity not started, unable to resolve Intent" ; exit 0' : 'echo "Status: ok"'}; cat > /dev/null 2>&1 || true ;;
  *dumpsys*) echo "    mResumedActivity: ActivityRecord{t12 u0 ${foreground} t12}" ;;
  *getprop*) echo 1 ;;
  *screencap*) printf '\\x89PNG\\r\\n\\x1a\\n'; head -c 2048 /dev/zero ;;
  # Every other call eats stdin, the way a real adb shell does.
  *) cat > /dev/null 2>&1 || true ;;
esac
`,
  );
  chmodSync(path, 0o755);
  return marker;
}

function workspace() {
  const work = mkdtempSync(join(tmpdir(), 'captures-'));
  const bin = join(work, 'bin');
  const out = join(work, 'out');
  mkdirSync(bin);
  mkdirSync(out);
  const apk = join(work, 'app-debug.apk');
  writeFileSync(apk, 'not really an apk');
  return { work, bin, out, apk };
}

function run(
  locale: string,
  scheme: string,
  options: StubOptions = {},
  { withApk = true } = {},
) {
  const { bin, out, apk } = workspace();
  const marker = stubAdb(bin, options);
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    PATH: `${bin}:${process.env.PATH}`,
    OUT_DIR: out,
    CAPTURE_SETTLE_SECONDS: '0',
  };
  if (withApk) env.APK_PATH = apk;
  else delete env.APK_PATH;
  const exec = () =>
    execFileSync('bash', ['scripts/capture-screens.sh', locale, scheme], {
      cwd: REPO,
      env,
      stdio: 'pipe',
      encoding: 'utf8',
    });
  return { exec, out, marker };
}

describe('the capture script captures every screen it lists', () => {
  it('installs the APK before capturing anything', () => {
    const { exec, marker } = run('en', 'light');
    exec();
    expect(existsSync(marker)).toBe(true);
  });

  it('produces one file per pre-auth screen, not one per cell', () => {
    const { exec, out } = run('en', 'light');
    exec();
    expect(readdirSync(out).sort()).toEqual([
      'forgot-password-en-light.png',
      'sign-in-en-light.png',
      'sign-up-en-light.png',
      'verify-email-en-light.png',
    ]);
  });

  it('refuses to run without an APK instead of photographing the launcher', () => {
    const { exec } = run('en', 'light', {}, { withApk: false });
    expect(exec).toThrow();
  });

  it('fails when the app is not the resumed activity', () => {
    // The exact failure that produced sixteen launcher screenshots: the deep
    // link resolved to nothing, the home screen stayed in front, and the run
    // still reported success.
    const { exec } = run('en', 'light', {
      foreground: 'com.android.launcher3/.Launcher',
    });
    expect(exec).toThrow(/foreground activity is not com\.avuny\.workout/);
  });

  it('fails when the launch reports an error', () => {
    const { exec } = run('en', 'light', { startError: true });
    expect(exec).toThrow(/am start reported an error/);
  });

  it('fails when the install fails', () => {
    const { exec } = run('en', 'light', { installFails: true });
    expect(exec).toThrow(/adb install failed/);
  });
});
