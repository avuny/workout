import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  writeFileSync,
} from 'node:fs';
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
  uiTree?: string;
  // The small device: the guest action is below the fold and absent from
  // the UI tree until a swipe brings it on screen.
  guestBelowFold?: boolean;
  // The screen auto-focuses its first field on arrival (Verify Email,
  // issue 168), so the fill field is already focused when the fill starts.
  fieldFocused?: boolean;
  // The keyboard is up in every frame, as it is on the form screens: the
  // IME window the harness must measure and record beside each capture
  // (issue 175, run 50315602262: rows 1499-2303 of 2400).
  imeTop?: number;
};

function stubAdb(dir: string, options: StubOptions = {}): string {
  const path = join(dir, 'adb');
  const marker = join(dir, 'installed.marker');
  const foreground = options.foreground ?? 'com.avuny.workout/.MainActivity';
  // Fields carry bounds because the capture script taps them by geometry, and
  // they carry no text until something is typed: an empty form is what the
  // screen looks like before the fill, and a stub whose fields were already
  // "filled" could not tell a landed fill from a missing one.
  const tree = (typed: string) =>
    `<?xml version='1.0' encoding='UTF-8' standalone='yes' ?><hierarchy rotation="0"><node index="0" text="" class="android.widget.FrameLayout" bounds="[0,0][1080,2400]"><node index="0" text="Sign in" class="android.widget.TextView" bounds="[40,200][600,260]" /><node index="1" text="${typed}" class="android.widget.EditText" focused="${options.fieldFocused ? 'true' : 'false'}" bounds="[40,300][600,380]" /><node index="2" text="" class="android.widget.EditText" focused="false" bounds="[40,420][600,500]" /><node index="3" resource-id="login-guest" text="Continue Without an Account" class="android.widget.TextView" bounds="[40,600][600,660]" /></node></hierarchy>`;
  const redboxTree = `<?xml version='1.0' encoding='UTF-8' standalone='yes' ?><hierarchy rotation="0"><node index="0" text="Unable to load script. Make sure you are running Metro or that your bundle index.android.bundle is packaged correctly for release." class="android.widget.TextView" /></hierarchy>`;
  const uiXml = options.uiTree === 'redbox' ? redboxTree : tree('');
  // What `input text` typed, so the next dump can show it and so the test can
  // read it back. A file rather than a variable because the stub is a separate
  // process per adb call.
  const typedFile = join(dir, 'typed.txt');
  // Append-only record of everything typed, because the per-screen file is
  // cleared on each launch the way a fresh screen clears its fields, and the
  // assertion needs the whole run rather than the last screen's state.
  const typedLog = join(dir, 'typed.log');
  // The guest seed (#155): tapping the guest action writes the marker the
  // real app writes to secure storage, and from then on the tree is the
  // tabs, not sign-in. Only a tap on the guest node's centre counts, so the
  // fill taps on fields cannot seed a session by accident.
  const guestMarker = join(dir, 'guest.marker');
  const tapLog = join(dir, 'tap.log');
  const tabsXmlPath = join(dir, 'tabs.xml');
  writeFileSync(
    tabsXmlPath,
    `<?xml version='1.0' encoding='UTF-8' standalone='yes' ?><hierarchy rotation="0"><node index="0" text="" class="android.widget.FrameLayout" bounds="[0,0][1080,2400]"><node index="0" text="Workout" class="android.widget.TextView" bounds="[40,200][600,260]" /><node index="1" text="Exercises" class="android.widget.TextView" bounds="[40,300][600,360]" /><node index="2" text="Profile" class="android.widget.TextView" bounds="[40,420][600,480]" /></node></hierarchy>`,
  );
  const scrolledMarker = join(dir, 'scrolled.marker');
  const belowFoldXmlPath = join(dir, 'below-fold.xml');
  writeFileSync(
    belowFoldXmlPath,
    tree('').replace(/<node index="3"[^>]*\/>/, ''),
  );
  const filledXmlPath = join(dir, 'filled.xml');
  const emptyXmlPath = join(dir, 'empty.xml');
  writeFileSync(emptyXmlPath, uiXml);
  writeFileSync(filledXmlPath, tree('@TYPED@'));
  // `ignores-typing` models the device that takes the keystrokes and shows
  // nothing, which is the failure the script's own guard has to catch.
  const recordTyping =
    options.uiTree === 'ignores-typing'
      ? ':'
      : `for last in "$@"; do :; done; printf '%s%s' "$(cat '${typedFile}' 2>/dev/null || true)" "$last" > '${typedFile}'; printf '%s\\n' "$last" >> '${typedLog}'`;
  writeFileSync(
    path,
    `#!/usr/bin/env bash
case "$*" in
  *install*) ${options.installFails ? 'echo "Failure [INSTALL_FAILED_INVALID_APK]" >&2; exit 1' : `touch '${marker}'; echo Success`} ;;
  *"am start"*) rm -f '${typedFile}'; ${options.startError ? 'echo "Error: Activity not started, unable to resolve Intent" ; exit 0' : 'echo "Status: ok"'}; cat > /dev/null 2>&1 || true ;;
  *"dumpsys window"*) ${options.imeTop === undefined ? 'echo "  Window #0 Window{abc u0 com.avuny.workout/.MainActivity}:"; echo "      mFrame=[0,0][1080,2400] last=[0,0][1080,2400]"; echo "          InsetsSource type=ime frame=Rect(0, 2400 - 1080, 2400) visible=false"; echo "  Window #6 Window{def u0 InputMethod}:"; echo "      mViewVisibility=0x8 mHaveFrame=true"; echo "      Frames: containing=[0,0][1080,2400] parent=[0,0][1080,2400]"; echo "              content=[0,1499][1080,2304] visible=[0,1499][1080,2304]"; echo "      mFrame=[0,0][1080,2400] last=[0,0][1080,2400]"; echo "      isVisible=false"' : `echo "  Window #0 Window{abc u0 com.avuny.workout/.MainActivity}:"; echo "      mFrame=[0,0][1080,2400] last=[0,0][1080,2400]"; echo "          InsetsSource type=ime frame=Rect(0, ${options.imeTop} - 1080, 2400) visible=true"; echo "  Window #6 Window{def u0 InputMethod}:"; echo "      mViewVisibility=0x0 mHaveFrame=true"; echo "      Frames: frame=[0,${options.imeTop}][1080,2304] containing=[0,0][1080,2400]"; echo "              content=[0,${options.imeTop}][1080,2304] visible=[0,${options.imeTop}][1080,2304]"; echo "      mFrame=Rect(0, 0 - 1080, 2400) last=[0,0][1080,2400]"`} ;;
  *dumpsys*) echo "    mResumedActivity: ActivityRecord{t12 u0 ${foreground} t12}" ;;
  *uiautomator*) echo "UI hierchary dumped to: /sdcard/window.xml" ;;
  *"cat /sdcard/window.xml"*)
    typed="$(cat '${typedFile}' 2>/dev/null || true)"
    if [ -n "$typed" ]; then sed "s/@TYPED@/$typed/g" '${filledXmlPath}'; elif [ -f '${guestMarker}' ]; then cat '${tabsXmlPath}'; elif ${options.guestBelowFold ? `[ ! -f '${scrolledMarker}' ]` : 'false'}; then cat '${belowFoldXmlPath}'; else cat '${emptyXmlPath}'; fi ;;
  *"wm size"*) echo "Physical size: 320x640" ;;
  *"input swipe"*) touch '${scrolledMarker}' ;;
  *"input text "*) ${recordTyping} ;;
  *"input tap"*) echo "$*" >> '${tapLog}'; case "$*" in *"320 630"*) touch '${guestMarker}' ;; esac ;;
  *getprop*) echo 1 ;;
  *screencap*) { printf '\\x89PNG\\r\\n\\x1a\\n'; head -c 2048 /dev/zero; cat '${typedFile}' 2>/dev/null || true; } ;;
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
  { withApk = true, mode }: { withApk?: boolean; mode?: string } = {},
) {
  const { bin, out, apk } = workspace();
  const marker = stubAdb(bin, options);
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    PATH: `${bin}:${process.env.PATH}`,
    OUT_DIR: out,
    CAPTURE_SETTLE_SECONDS: '0',
    CAPTURE_FILL_SETTLE_SECONDS: '0',
    CAPTURE_FILL_KEY_SETTLE_SECONDS: '0',
    // Every pause the script takes is zeroed. This is coordinator ruling
    // 7810853410, option 2: the spawn is stubbed (the adb above is a fake on
    // PATH, no device is ever touched) and the assertions are on what the
    // script does with it. The timeouts at 33a998dc were fixed sleeps plus
    // process spawns under load, not a device; the fix is removing
    // wall-clock from the harness, never a larger timeout, a retry or a skip.
    CAPTURE_SWIPE_SETTLE_SECONDS: '0',
    CAPTURE_POLL_SECONDS: '0',
    CAPTURE_MODE_SETTLE_SECONDS: '0',
    CAPTURE_REBOOT_SETTLE_SECONDS: '0',
    CAPTURE_RELAUNCH_SETTLE_SECONDS: '0',
  };
  if (withApk) env.APK_PATH = apk;
  else delete env.APK_PATH;
  const typed = join(bin, 'typed.log');
  const taps = join(bin, 'tap.log');
  const exec = () =>
    execFileSync(
      'bash',
      ['scripts/capture-screens.sh', locale, scheme, ...(mode ? [mode] : [])],
      {
        cwd: REPO,
        env,
        stdio: 'pipe',
        encoding: 'utf8',
      },
    );
  return { exec, out, marker, typed, taps };
}

describe('the capture script captures every screen it lists', () => {
  it('installs the APK before capturing anything', () => {
    const { exec, marker } = run('en', 'light');
    exec();
    expect(existsSync(marker)).toBe(true);
  });

  it('produces one file per manifest screen, signed-in included, not one per cell', () => {
    const { exec, out, taps } = run('en', 'light');
    exec();
    // Derived from the manifest, so adding a screen cannot leave this asserting
    // yesterday's set. Signed-in screens are in the set since #155, reached
    // by seeding the guest session through sign-in's own guest action.
    const screens: {
      id: string;
      fill?: unknown;
      scroll?: boolean;
      guest?: boolean;
    }[] = JSON.parse(
      readFileSync(join(__dirname, '../captures/manifest.json'), 'utf8'),
    ).screens.filter((s: { guest?: boolean }) => !s.guest);
    // The guest segment frames are capture-signed-in.sh's, not this loop's:
    // listing them here would photograph the Workout segment as History.
    // `scroll` adds a second frame from the bottom of the screen (#179), so
    // the expected set is derived from the manifest rather than typed out.
    const expected = screens.flatMap((s) => {
      const files = [`${s.id}-en-light.png`];
      if (s.fill !== undefined) files.push(`${s.id}-filled-en-light.png`);
      if (s.scroll === true) files.push(`${s.id}-en-light-scrolled.png`);
      return files;
    });
    expect(
      readdirSync(out)
        .filter((f) => f.endsWith('.png'))
        .sort(),
    ).toEqual(expected.sort());
    // Every frame carries its IME sidecar (issue 175); the stub has no
    // keyboard up, so each records null and the gate scans the full frame.
    for (const file of expected) {
      expect(
        JSON.parse(readFileSync(join(out, `${file}.ime.json`), 'utf8')),
      ).toEqual({
        imeTop: null,
      });
    }
    // The seed actually happened: a tap on the guest node's centre, which is
    // the only way the stub's tree stops being sign-in.
    expect(readFileSync(taps, 'utf8')).toContain('input tap 320 630');
  });

  it('types into the field and saves the filled state beside the empty one', () => {
    const { exec, out, typed } = run('en', 'light');
    exec();
    // The manifest's own text, not a value retyped here: this asserts the
    // harness types what the manifest says, into the field the manifest names.
    const manifest: { screens: { id: string; fill?: { text: string }[] }[] } =
      JSON.parse(
        readFileSync(join(__dirname, '../captures/manifest.json'), 'utf8'),
      );
    // Every fill in the manifest, in the order the script walks the screens.
    const expectedTyped = manifest.screens
      .filter((s) => s.fill !== undefined)
      .flatMap((s) => s.fill!.map((step) => step.text));
    // One line per character now, because the script types a character at a
    // time: the stream, in order, is what has to match the manifest.
    expect(
      readFileSync(typed, 'utf8').split('\n').filter(Boolean).join(''),
    ).toBe(expectedTyped.join(''));
    const first = manifest.screens.find((s) => s.fill !== undefined)!;
    const empty = readFileSync(join(out, `${first.id}-en-light.png`));
    const filled = readFileSync(join(out, `${first.id}-filled-en-light.png`));
    expect(filled.equals(empty)).toBe(false);
  });

  it('types into an already-focused fill field without tapping it', () => {
    // Verify Email auto-focuses box one (issue 168), so it arrives focused
    // with the keyboard open and, on a small device, a compacted header
    // shifting the boxes (issue 142). Aiming the fill tap in that layout
    // lost the typing on every capture-small leg at 83e42ec3, and again at
    // cd3774a2 with the keyboard dismissed first. A user types into the
    // focused box without tapping it; the script does the same, so no tap
    // lands on the field centre (320,340 in the stub tree) and the typing
    // still has to land.
    const { exec, typed, taps } = run('en', 'light', { fieldFocused: true });
    exec();
    expect(readFileSync(taps, 'utf8')).not.toContain('input tap 320 340');
    expect(
      readFileSync(typed, 'utf8').split('\n').filter(Boolean).join(''),
    ).toContain('123456');
  });

  it('records the measured IME top beside each frame when the keyboard is up', () => {
    // Issue 175: ESC did not dismiss the keyboard on run 50315602262, so
    // the harness records where the IME sat and the gate excludes exactly
    // those rows. The stub prints the shape the two null runs proved the
    // parser must survive: run 50327952003 recorded null on every frame
    // when it assumed an unindented header, and run 50342463801 at 5a239d6
    // recorded null again with the diagnostic grep matching only the
    // InputMethod header - no ty=INPUT_METHOD, no bracket-form type=ime
    // line. So the stub has neither: the insets source is Rect form, the
    // IME section carries Frames: frame= and a Rect mFrame, and the
    // no-keyboard stub keeps a stale visible= frame under isVisible=false
    // so a parser that ignores hidden state records a keyboard that is
    // not there.
    const { exec, out } = run('en', 'dark', { imeTop: 1499 });
    exec();
    for (const file of [
      'verify-email-en-dark.png',
      'verify-email-filled-en-dark.png',
    ]) {
      expect(
        JSON.parse(readFileSync(join(out, `${file}.ime.json`), 'utf8')),
      ).toEqual({
        imeTop: 1499,
      });
    }
  });

  it('refuses to save a filled capture when the typing did not land', () => {
    // The stub keeps its field empty no matter what is typed, which is the
    // silent failure this guard exists for: the image would carry a name that
    // claims a live state and show an empty form.
    const { exec } = run('en', 'light', { uiTree: 'ignores-typing' });
    expect(exec).toThrow(/the fill did not land/);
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

  it('small mode scrolls the below-fold guest action on screen before tapping it', () => {
    // At eacf8bc2 all four capture-small legs failed while the tall legs
    // went green (agent-026, PR #163 comment 7818041446): below the fold
    // the guest action is absent from the tree, grep exits 1, and under
    // `set -euo pipefail` that killed the seed silently before its swipe
    // loop. No-match must be a value, and the script must scroll until the
    // action is on screen, for the seed and the small-device proof both.
    const { exec, out, taps } = run(
      'en',
      'light',
      { guestBelowFold: true },
      { mode: 'small' },
    );
    exec();
    expect(readdirSync(out)).toContain('sign-in-en-light-scrolled.png');
    expect(readFileSync(taps, 'utf8')).toContain('input tap 320 630');
  });

  it('fails when the screen shows the React Native bundle error instead of the app', () => {
    // A debug APK with no bundle renders "Unable to load script" and still puts
    // the app in front, so the foreground check alone passed it. This is the
    // second half of the same lesson as the launcher captures.
    const { exec } = run('en', 'light', { uiTree: 'redbox' });
    expect(exec).toThrow(/shows '(Metro|Unable to load script)'/);
  });
});

/**
 * `capture-signed-in.sh` is the acceptance evidence for the tab bar and its
 * segments, so its guest-persistence probe gets the same treatment as the
 * pre-auth script: a stub device that can land the app on a screen the probe
 * does not recognise, which is what an error boundary or a blank build looks
 * like from the outside.
 */
function stubSignedInAdb(
  dir: string,
  options: { unknownAfterHome?: boolean; guestTapLeavesApp?: boolean } = {},
) {
  const path = join(dir, 'adb');
  const tapped = join(dir, 'guest.tapped');
  const home = join(dir, 'home.pressed');
  // Before the guest action is tapped: the sign-in screen, with the guest
  // action in the tree and on screen.
  const signInTree = `<?xml version='1.0' encoding='UTF-8' standalone='yes' ?><hierarchy rotation="0"><node index="0" text="" class="android.widget.FrameLayout" bounds="[0,0][1080,2400]"><node index="1" resource-id="login-guest" text="Continue without an account" class="android.widget.TextView" bounds="[40,600][900,680]" /></node></hierarchy>`;
  // After it: the tab bar with the Workout segment active, both segments in the
  // tree, and the two tabs the return frame walks through.
  const tabsTree = `<?xml version='1.0' encoding='UTF-8' standalone='yes' ?><hierarchy rotation="0"><node index="0" text="" class="android.widget.FrameLayout" bounds="[0,0][1080,2400]"><node index="1" resource-id="workout-segment" text="" class="android.view.View" bounds="[40,300][1040,400]" /><node index="2" text="Workout" class="android.widget.TextView" bounds="[40,300][400,400]" /><node index="3" text="History" class="android.widget.TextView" bounds="[640,300][1040,400]" /><node index="4" content-desc="Profile" text="" class="android.view.View" bounds="[0,2280][360,2400]" /><node index="5" content-desc="Workout" text="" class="android.view.View" bounds="[360,2280][720,2400]" /></node></hierarchy>`;
  // What a crash or a failed bundle looks like: in front, and none of the three
  // states the probe knows how to classify.
  const unknownTree = `<?xml version='1.0' encoding='UTF-8' standalone='yes' ?><hierarchy rotation="0"><node index="0" text="" class="android.widget.FrameLayout" bounds="[0,0][1080,2400]"><node index="1" resource-id="error-boundary" text="Something went wrong" class="android.widget.TextView" bounds="[40,600][900,680]" /></node></hierarchy>`;
  // What #181's four tall legs actually saw one step after the guest tap:
  // the launcher's app drawer, because the app had left the foreground.
  const launcherTree = `<?xml version='1.0' encoding='UTF-8' standalone='yes' ?><hierarchy rotation="0"><node index="0" resource-id="com.android.launcher3:id/apps_view" class="android.widget.FrameLayout" bounds="[0,0][1080,2400]"><node index="1" text="Workout" class="android.widget.TextView" bounds="[40,600][400,680]" /></node></hierarchy>`;
  for (const [name, xml] of [
    ['signin.xml', signInTree],
    ['tabs.xml', tabsTree],
    ['unknown.xml', unknownTree],
    ['launcher.xml', launcherTree],
  ] as const) {
    writeFileSync(join(dir, name), xml);
  }
  // The script waits for the app to settle; a stub device settles instantly.
  const noSleep = join(dir, 'sleep');
  writeFileSync(noSleep, '#!/usr/bin/env bash\nexit 0\n');
  chmodSync(noSleep, 0o755);
  writeFileSync(
    path,
    `#!/usr/bin/env bash
case "$*" in
  *"input tap"*) printf 'x' >> '${dir}/taps.log'; touch '${tapped}'; echo ok ;;
  *keyevent*) touch '${home}'; echo ok ;;
  *"wm size"*) echo "Physical size: 1080x2400" ;;
  *uiautomator*) echo "UI hierchary dumped to: /sdcard/window.xml" ;;
  *"cat /sdcard/window.xml"*)
    if [ -f '${home}' ] && [ '${options.unknownAfterHome ? 'yes' : 'no'}' = yes ]; then cat '${dir}/unknown.xml'
    elif [ -f '${tapped}' ] && [ '${options.guestTapLeavesApp ? 'yes' : 'no'}' = yes ]; then cat '${dir}/launcher.xml'
    elif [ -f '${tapped}' ]; then cat '${dir}/tabs.xml'
    else cat '${dir}/signin.xml'; fi ;;
  *logcat*) echo "FATAL EXCEPTION: main" ; echo "Process: com.avuny.workout, PID: 4242" ;;
  *dumpsys*) echo "mCurrentFocus=Window{0 u0 com.android.launcher3/com.android.launcher3.Launcher}" ; echo "com.avuny.workout" ;;
  *"am start"*) echo "Status: ok" ;;
  # The frames carry the tap count, so the segment tap has to produce a frame
  # that differs from the one before it, the way a real device does.
  *screencap*) { printf '\\x89PNG\\r\\n\\x1a\\n'; head -c 2048 /dev/zero; cat '${dir}/taps.log' 2>/dev/null || true; } ;;
  *) cat > /dev/null 2>&1 || true ;;
esac
`,
  );
  chmodSync(path, 0o755);
}

function runSignedIn(
  locale: string,
  scheme: string,
  options: { unknownAfterHome?: boolean; guestTapLeavesApp?: boolean } = {},
) {
  const { bin, out } = workspace();
  stubSignedInAdb(bin, options);
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    PATH: `${bin}:${process.env.PATH}`,
    OUT_DIR: out,
    CAPTURE_SETTLE_SECONDS: '0',
    CAPTURE_POLL_SECONDS: '0',
    CAPTURE_RELAUNCH_SETTLE_SECONDS: '0',
  };
  const exec = () =>
    execFileSync('bash', ['scripts/capture-signed-in.sh', locale, scheme], {
      cwd: REPO,
      env,
      stdio: 'pipe',
      encoding: 'utf8',
    });
  return { exec, out };
}

describe('the signed-in capture script', () => {
  it('fails when a guest persistence step lands on a screen it does not recognise', () => {
    // The probe used to return success for a screen it could not classify, so
    // an error screen or a blank build would have been recorded as a passing
    // step. This is the assertion that makes the harness able to fail.
    const { exec } = runSignedIn('en', 'light', { unknownAfterHome: true });
    expect(exec).toThrow(/unrecognised screen/);
  });

  it('writes the logcat diagnostics when the guest tap leaves the app', () => {
    // #181: the tree after the tap was the launcher, which proves the app
    // left the foreground and nothing about why. The leg must still fail,
    // and the crash buffer and focused window must be on disk beside the
    // failure frame, or the next person is back to reading code.
    const { exec, out } = runSignedIn('en', 'light', {
      guestTapLeavesApp: true,
    });
    expect(exec).toThrow(/signed-in proof FAILED/);
    const diagnostics = readFileSync(join(out, 'logcat-en-light.txt'), 'utf8');
    expect(diagnostics).toContain('FATAL EXCEPTION');
    expect(diagnostics).toContain('mCurrentFocus');
    expect(diagnostics).toContain('com.avuny.workout');
  });

  it('passes when every guest step lands back on the tabs', () => {
    // The guard above must not be passing because the script dies earlier for
    // an unrelated reason: this run walks the same path and completes.
    const { exec, out } = runSignedIn('en', 'light');
    exec();
    expect(existsSync(join(out, 'guest-3-relaunch-en-light.png'))).toBe(true);
    // The History segment is this script's frame; the Workout segment is the
    // ordinary loop's `workout` screen since #155, so writing it again under
    // a tabs-workout name is the duplicate the gate failed at 0af13ec5.
    expect(existsSync(join(out, 'tabs-history-en-light.png'))).toBe(true);
    // And its IME sidecar beside it (issue 175): on run 50342463801
    // tabs-history was the one pair with no sidecar arrived, because this
    // script never wrote one. The stub dump has no InputMethod section,
    // so the measured value is null, recorded rather than missing.
    expect(
      JSON.parse(
        readFileSync(join(out, 'tabs-history-en-light.png.ime.json'), 'utf8'),
      ),
    ).toEqual({
      imeTop: null,
    });
    expect(existsSync(join(out, 'tabs-workout-en-light.png'))).toBe(false);
  });
});

/**
 * The flow leg's coverage claim (#260).
 *
 * A green capture leg used to mean "the steps that ran passed", not "the flows
 * this repo has were captured": at 977d5533 the leg ran three scripts, uploaded
 * 108 frames and reported success while not one of them was of the Workout tab
 * after Finish, because the script had no `log-workout` section at all. The
 * manifest in the script is now the claim, and this keeps it honest: a frame the
 * script shoots but the manifest does not promise, or a frame it promises and no
 * longer shoots, fails here rather than in a 20-minute run.
 */
describe('the flow leg promises exactly the frames it shoots (#260)', () => {
  const script = readFileSync(
    join(REPO, 'scripts/capture-create-flows.sh'),
    'utf8',
  );

  it('keeps every stage frame list equal to the frames the script shoots', () => {
    // The promise is per stage now, because a leg can run one stage (#241). The
    // union is still the coverage claim, and it still has to be exactly what the
    // script shoots: a frame promised and never shot fails a leg, and a frame
    // shot but unlisted fails the manifest check.
    const promised = [
      ...new Set(
        [
          ...script.matchAll(
            /^\s*(?:exercises|create-workout|log-workout)\)\n\s*echo "([^"]+)"/gm,
          ),
        ]
          .flatMap((m) => m[1].split(' '))
          .filter(Boolean),
      ),
    ].sort();
    const shot = [
      ...new Set(
        [...script.matchAll(/^\s*shoot "([^"]+)"/gm)].map((m) => m[1]),
      ),
    ].sort();

    expect(promised.length).toBeGreaterThan(0);
    expect(promised).toEqual(shot);
  });

  it('can drive one stage instead of the whole matrix', () => {
    // A harness change should cost a minute, not a leg: STAGES selects the
    // stages, and every stage in the default list has a function to run.
    const defaultStages =
      script.match(/^STAGES="\$\{STAGES:-([^}]+)\}"/m)?.[1] ?? '';
    const stages = defaultStages.split(' ').filter(Boolean);
    expect(stages).toEqual(['exercises', 'create-workout', 'log-workout']);
    for (const stage of stages) {
      const fn = `stage_${stage.replace('-', '_')}`;
      expect(script).toContain(`${fn}()`);
      expect(script).toMatch(new RegExp(`^\\s*${stage}\\) ${fn} ;;`, 'm'));
    }
    expect(script).toContain('unknown stage');
  });

  it('settles the IME contacts prompt by holding the permission, not by saying so', () => {
    // At 9d53017 the harness printed that it had denied the IME's contacts
    // access and the "Allow Android Keyboard (AOSP) to access your contacts?"
    // dialog was raised anyway, over an intact session. An appop is not the
    // grant state the dialog is gated on, so the fix is the grant itself, and
    // the pass condition is the grant read back rather than a command issued.
    expect(script).toContain('pm grant');
    expect(script).toContain('granted=true');
    expect(script).not.toMatch(/^\s*adb shell appops set/m);
    // And the settlement's result has to reach the leg's exit code. It runs
    // before `fail` exists and `fail` is reset when the stages start, so a
    // bare `settle_ime_permissions` was a check nothing could fail.
    expect(script).toMatch(/settle_ime_permissions \|\| SETUP_FAIL=1/);
    expect(script).toMatch(/^fail=\$SETUP_FAIL$/m);
  });

  it('confirms the IME grant from the grant line, not from the declaration', () => {
    // At 730bae9 every leg printed "does not hold it after the grant" while the
    // finish frames showed no dialog: the check read the first READ_CONTACTS
    // line, which is the declaration under requested permissions, and concluded
    // "not granted" from it. The grant state is a second line.
    const fn =
      script.match(/^settle_ime_permissions\(\) \{[\s\S]*?^\}/m)?.[0] ?? '';
    expect(fn).toContain('READ_CONTACTS');
    const run = (dump: string) => {
      try {
        const out = execFileSync(
          'bash',
          [
            '-c',
            `adb() { case "$*" in *dumpsys*) printf '%s\\n' "$FAKE_DUMP";; *default_input_method*) printf 'com.android.inputmethod.latin/.LatinIME\\n';; esac; }\n${fn}\nsettle_ime_permissions`,
          ],
          {
            env: { ...process.env, FAKE_DUMP: dump },
            encoding: 'utf8',
            stdio: 'pipe',
          },
        );
        return { status: 0, out };
      } catch (error) {
        const failed = error as { status?: number; stderr?: string };
        return { status: failed.status ?? 1, out: failed.stderr ?? '' };
      }
    };
    const declared = '      android.permission.READ_CONTACTS';
    const granted =
      '      android.permission.READ_CONTACTS: granted=true, flags=[ USER_SET ]';
    // The real shape: the declaration comes first, the grant state second.
    expect(run(`${declared}\n  runtime permissions:\n${granted}`).status).toBe(0);
    // An app that never asks has nothing to raise.
    expect(run('      android.permission.INTERNET').status).toBe(0);
    // Declared with no grant line is a read that did not confirm, and it says
    // that rather than reporting the permission absent.
    const unconfirmed = run(declared);
    expect(unconfirmed.status).not.toBe(0);
    expect(unconfirmed.out).toContain('cannot confirm');
    expect(unconfirmed.out).toContain(declared.trim());
  });

  it('fails the leg when a window other than the app holds the foreground', () => {
    // The assertion's own failure path, driven through the function the script
    // actually runs. A check whose result is discarded is not a check - and it
    // is worse than a missing one, because it appears in the output as a line
    // that ran. The startup checks used to set `fail` before the leg's
    // accumulator existed, and the accumulator was reset to 0 after them, so
    // this assertion could not fail a leg. Its result now travels in
    // SETUP_FAIL, which is folded in at the reset.
    const fn =
      script.match(/^assert_app_in_foreground\(\) \{[\s\S]*?^\}/m)?.[0] ?? '';
    expect(fn).toContain('mCurrentFocus');
    const run = (focus: string) => {
      try {
        execFileSync(
          'bash',
          ['-c', `adb() { printf '%s\\n' "$ADB_FOCUS"; }\n${fn}\nassert_app_in_foreground`],
          {
            env: { ...process.env, ADB_FOCUS: focus },
            encoding: 'utf8',
            stdio: 'pipe',
          },
        );
        return 0;
      } catch (error) {
        return (error as { status?: number }).status ?? 1;
      }
    };
    // The launcher, which is what a window that is not the app looks like.
    expect(run('  mCurrentFocus=Window{abc u0 com.android.launcher3/.Launcher}')).not.toBe(0);
    // And the pass, so the failure above is the focus and not the harness.
    expect(run('  mCurrentFocus=Window{abc u0 com.avuny.workout/.MainActivity}')).toBe(0);
    // Both startup results reach the accumulator, by name.
    expect(script).toMatch(/^SETUP_FAIL=0$/m);
    expect(script).toMatch(/^assert_app_in_foreground \|\| SETUP_FAIL=1$/m);
    expect(script).toMatch(/^fail=\$SETUP_FAIL$/m);
  });

  it('reads the row from the app\'s own store lines, and tells a read failure from an absent row', () => {
    // At 730bae9 the harness pulled the database with `run-as`, which a release
    // build refuses, and then printed "the store holds no completed set row"
    // from a file that was never a database. A check must distinguish "I could
    // not read it" from "it is not there", so the row is read from the app's own
    // logged read-back (#266) and the three states are asserted separately.
    const fn =
      script.match(/^read_back_set_row\(\) \{[\s\S]*?^\}/m)?.[0] ?? '';
    expect(fn).toContain('[workout] store:');
    expect(fn).not.toMatch(/adb[^\n]*run-as/);
    const run = (log: string) => {
      try {
        const out = execFileSync(
          'bash',
          [
            '-c',
            `adb() { printf '%s\\n' "$FAKE_LOG"; }\n${fn}\nread_back_set_row set`,
          ],
          {
            env: { ...process.env, FAKE_LOG: log },
            encoding: 'utf8',
            stdio: 'pipe',
          },
        );
        return { status: 0, out };
      } catch (error) {
        const failed = error as { status?: number; stderr?: string };
        return { status: failed.status ?? 1, out: failed.stderr ?? '' };
      }
    };
    const completed =
      '[workout] store: session=w1 set=s3 weight=80 reps=12 completed=yes';
    // The row is there, and the count agrees with it.
    expect(run(`${completed}\n[workout] store: session=w1 rows=1`).status).toBe(0);
    // A read failure is named as a read failure, not as an absent row.
    const readFailed = run('[workout] store: read failed Error: disk I/O error');
    expect(readFailed.status).not.toBe(0);
    expect(readFailed.out).toContain('read failure');
    // No store line at all is a head that cannot produce the verdict, and it
    // says so rather than reporting an absence.
    const unmeasurable = run('something else entirely');
    expect(unmeasurable.status).not.toBe(0);
    expect(unmeasurable.out).toContain('#266');
    // A completed read that does not hold the row is the only case that is
    // allowed to say the row is not there, and it prints what it did read.
    const absent = run(
      '[workout] store: session=w1 set=s3 weight=60 reps=10 completed=yes\n[workout] store: session=w1 rows=1',
    );
    expect(absent.status).not.toBe(0);
    expect(absent.out).toContain('no completed 80x12 set row');
    expect(absent.out).toContain('weight=60');
    // And the count is read, not assumed: two rows is not one.
    const two = run(
      `${completed}\n[workout] store: session=w1 set=s4 weight=80 reps=12 completed=yes\n[workout] store: session=w1 rows=2`,
    );
    expect(two.status).not.toBe(0);
    expect(two.out).toContain('rows=2');
  });

  it('waits for the save-as-template prompt instead of deciding once that it is absent', () => {
    // At 730bae9 the prompt mounted late - it is state set after the session,
    // entitlements and repository resolve - so the check found nothing at 4s and
    // the frame at 13s showed it painted across the hub. A single look is not a
    // measurement of a prompt that arrives late.
    const fn =
      script.match(/^dismiss_save_as_template_prompt\(\) \{[\s\S]*?^\}/m)?.[0] ??
      '';
    expect(fn).toContain('save-workout-as-template-dismiss');
    expect(fn).toContain('CAPTURE_PROMPT_DEADLINE_SECONDS');
    expect(fn).toMatch(/while :/);
    // And it reports the window it watched, rather than claiming absence.
    expect(fn).not.toContain('is not in the tree; nothing to dismiss');
    expect(fn).toContain('within ${deadline}s');
    // And the prompt is recorded deliberately, before it is dismissed, so the
    // state a person sees is in the frame set on purpose (#257).
    expect(fn).toContain('shoot "log-session-save-template"');
    const frames =
      script.match(/log-workout\)\n\s*echo "([^"]+)"/)?.[1] ?? '';
    expect(frames).toContain('log-session-save-template');
  });

  it('reports a retried step instead of absorbing it', () => {
    // A retry can turn a genuine product defect into a pass, so the evidence
    // says which steps only passed on the second or third try.
    expect(script).toContain('note_retry()');
    expect(script).toContain('steps that needed a retry');
    expect(script).toMatch(/note_retry "\$name" "\$attempt"/);
  });

  it('does not let the tree short-circuit the cache on a broken read', () => {
    // The first blind run failed because tap_until asked id_present first, which
    // dumps, which was broken - so it reported "not on screen" and never reached
    // the cached-bounds path in tap_id.
    const from = script.indexOf('tap_until() {');
    const tapUntil = script.slice(
      from,
      script.indexOf('\nset_is_completed()', from),
    );
    expect(tapUntil).toMatch(/if ! read_broken; then/);
  });

  it('says whether the picker row tap missed or was ignored', () => {
    // The picker stays open for two different reasons - the tap missed the row,
    // or the tap landed and the app ignored it - and they belong to different
    // owners. The failure path prints the picker's ids, where the row is now and
    // whether the session gained an exercise (#241).
    const from = script.indexOf('tap_picker_row() {');
    const tapPickerRow = script.slice(from, script.indexOf('\ntap_seeded_row()', from));
    expect(tapPickerRow).toContain('the picker after the tap');
    expect(tapPickerRow).toContain("the row 'Barbell Squat' is at");
    expect(tapPickerRow).toContain("the session's exercise ids");
  });

  it('waits for a control that renders late, on a wall-clock deadline, and reports before judging', () => {
    // Run 50600842490: the pre-check missed workout-exercise-0-add-set 2.1s after
    // the frame, and the next dump 2.1s later had it with 59 nodes and 59 ids -
    // the control was being drawn, not missing.
    //
    // The window was twenty samples, which read as "at most twenty seconds" and
    // were fifty-nine: a sample dumps the tree, and on the emulator the dump costs
    // about three seconds. So the deadline is wall-clock now, calibrated from the
    // legs in run 50809062526 (en light 0.4s, ar light 6.1s, ar dark 12.4s, en
    // dark 30.8s) against the leg that failed after the whole 59s window (job
    // 156806834588, same head). It still fails loudly with the whole tree.
    // Generous rather than tuned: 75s was still not enough on en light at
    // 8d8b27a (job 156847655962), where the control was in the dump four seconds
    // after the deadline expired. 180s is three times the window that failed, and
    // the leg reports the draw time either way so the matrix answers the question
    // instead of the timeout being guessed at.
    expect(script).toContain('PRECHECK_DEADLINE="${CAPTURE_PRECHECK_DEADLINE_SECONDS:-180}"');
    const from = script.indexOf('tap_until() {');
    const tapUntil = script.slice(from, script.indexOf('\nset_is_completed()', from));
    expect(tapUntil).toContain('-ge "$PRECHECK_DEADLINE"');
    expect(tapUntil).toContain('if read_broken; then seen=2; break; fi');
    expect(tapUntil).toContain('every id in it:');
    // The observation is printed before any judgement about the outcome. On the
    // first attempt nothing has been tapped in this call, so an outcome check can
    // only wait on a state this path never produced - 16s inside set_row_exists
    // on the ar dark leg at 3bc15824, for a control that was in the very next dump.
    const printed = tapUntil.indexOf('is not on screen after ${PRECHECK_DEADLINE}s');
    const judged = tapUntil.indexOf('if [ "$attempt" -gt 1 ] && "$check"; then');
    expect(printed).toBeGreaterThan(0);
    expect(judged).toBeGreaterThan(printed);
    // Every control reports its draw time, pass or fail, so one matrix gives a
    // distribution rather than a verdict on one number.
    expect(tapUntil).toContain('the $name control was drawn after ${waited}s (attempt $attempt)');
    // And when it arrives after the deadline, the dump says how late it was.
    expect(tapUntil).toContain('was drawn after $(( $(date +%s) - wait_start ))s - after the ${PRECHECK_DEADLINE}s deadline expired');
    // And the unguarded form - the check running when no tap was made - is gone.
    // The check after a real tap, further down, is untouched: that one has
    // something to judge.
    expect(tapUntil).not.toContain(
      'if "$check"; then\n          echo "the $name control is gone and the check passed (attempt $attempt)"',
    );
  });

  it('takes the log count before the action that logs the line', () => {
    // wait_for_log read its own baseline after the tap, so a line the app writes
    // synchronously with the tap was already counted and the wait looked for a
    // second one that never comes. Run 50604649928 failed twice on it - en light
    // and ar dark both had `session: finished` in the buffer the whole time -
    // and the diagnostic dump printed the line in the same block as the claim
    // that it was absent.
    const fn = script.slice(
      script.indexOf('wait_for_log() {'),
      script.indexOf('\n# uiautomator cannot dump'),
    );
    expect(fn).toContain('before="$3"');
    expect(fn).not.toMatch(/before="\$\(log_count/);
    expect(fn).toContain('needs the count from before the action');
    // Both call sites count first, then act.
    const typedBefore = script.indexOf(
      'typed_before="$(log_count "[workout] set: id=")"',
    );
    const typesWeight = script.indexOf('type_into_id workout-set-0-0-weightKg');
    expect(typedBefore).toBeGreaterThan(0);
    expect(typedBefore).toBeLessThan(typesWeight);
    const finishedBefore = script.indexOf(
      'finished_before="$(log_count "[workout] session: finished")"',
    );
    const tapsFinish = script.indexOf('tap_until "Finish"');
    expect(finishedBefore).toBeGreaterThan(0);
    expect(finishedBefore).toBeLessThan(tapsFinish);
  });

  it('dismisses the save-as-template prompt before asserting the session closed', () => {
    // The prompt is a modal window, so while it is up the workout tab is not the
    // tree: session_is_closed looked for workout-start-empty, could not see it,
    // and reported a session that had closed as one that had not (run
    // 50604649928, en light). The prompt is dismissed by its own control, and
    // the dismissal comes before the frame and before the assertion.
    const fn = script.slice(
      script.indexOf('dismiss_save_as_template_prompt() {'),
      script.indexOf('\nsession_is_closed() {'),
    );
    expect(fn).toContain('save-workout-as-template-dismiss');
    expect(fn).toContain('id_present');
    const dismiss = script.indexOf('dismiss_save_as_template_prompt\n');
    const frame = script.indexOf('shoot "log-session-finished"');
    const closure = script.indexOf('the session did not close after Finish');
    expect(dismiss).toBeGreaterThan(0);
    expect(dismiss).toBeLessThan(frame);
    expect(frame).toBeLessThan(closure);
  });

  it('names which clause of the closure predicate failed', () => {
    // "the session did not close" over four separate dumps cannot say whether
    // the empty state was covered, or a session control came back. One dump,
    // every clause reported with its value.
    const fn = script.slice(
      script.indexOf('session_is_closed() {'),
      script.indexOf('\n# Type into the field'),
    );
    expect(fn).toContain('workout-start-empty=$start');
    expect(fn).toContain('workout-finish=$finish');
    expect(fn).toContain('workout-exercise-0-add-set=$addset');
    expect(fn).toContain('workout-set-0-0-weightKg=$weight');
  });

  it('judges the first tap after typing on the app line, after the tap', () => {
    // Run 50627000775, en dark: the harness declared the first tap had failed at
    // 13:10:04.608, and the same tap retried at 13:10:11.894 completed the set.
    // The judgement was a single sample taken a POLL after the tap, which is a
    // sample of the render before the write landed. It is a bounded wait now,
    // and it must sit after the tap it judges.
    //
    // On the integration branch the wait itself moved into strip_matches, which
    // polls to a deadline instead of sampling once (#271), so await_set_completed
    // is the named call site rather than a second loop around it: nesting #290's
    // loop inside #271's poll would have made one 15-second deadline twenty.
    const tap = script.indexOf(
      'tap_id "Complete set (first tap, keyboard up)" workout-set-0-0-complete',
    );
    const judged = script.indexOf('if ! await_set_completed; then');
    expect(tap).toBeGreaterThan(0);
    expect(judged).toBeGreaterThan(tap);
    expect(script).toContain('await_set_completed() { set_is_completed; }');
    // The deadline, and it is the polling one - not a single sample.
    expect(script).toContain('STRIP_DEADLINE="${CAPTURE_STRIP_DEADLINE_SECONDS:-15}"');
    expect(script).toContain("set_is_completed() { strip_matches 'sets=1/1 volume=960'; }");
    // The old shape - a single sample a POLL after the tap - is gone.
    expect(script).not.toContain('sleep "$POLL"\n            if ! set_is_completed; then');
  });

  it('says when the strip is not instrumented instead of blaming the tap', () => {
    // #266's head 67308d07 emitted no `[workout] strip:` line at all - the strip
    // is #266's and the logging was #241's - and the harness reported "the
    // keyboard is eating taps" for it. A predicate that greps a line the build
    // never writes cannot tell a missing set from a missing instrument, and a
    // reader reasoned from the wrong sentence.
    //
    // The cause sentence #290 kept does not survive the integration branch: #271
    // had already removed it after it was wrong on all four legs, and dev states
    // what was observed instead. So the guard has to come before THAT message,
    // and the sentence it must not print is asserted absent rather than assumed.
    expect(script).toContain('strip_is_instrumented()');
    expect(script).toContain('strip_uninstrumented_note()');
    expect(script).toContain('the strip is not instrumented in this build');
    const branch = script.slice(
      script.indexOf('if ! await_set_completed; then'),
      script.indexOf('if tap_toggle_until "Complete set"'),
    );
    expect(branch).toContain('if ! strip_uninstrumented_note; then');
    expect(branch).toContain('did not complete the set. observed:');
    expect(branch.indexOf('strip_uninstrumented_note')).toBeLessThan(
      branch.indexOf('did not complete the set. observed:'),
    );
    expect(branch).not.toContain('keyboard is eating taps');
  });

  it('prints every id in the tree when a control is missing from a readable one', () => {
    // "Add set is not on screen" while the frame showed it: three different
    // fixes hide behind that sentence - the id is absent, it is named
    // differently, or the dumper dropped the node - and printing every id is
    // what tells them apart (#241, run 50597525531).
    const from = script.indexOf('tap_until() {');
    const tapUntil = script.slice(from, script.indexOf('\nset_is_completed()', from));
    expect(tapUntil).toContain('every id in it:');
    expect(tapUntil).toContain("sort -u >&2");
    expect(tapUntil).toContain('node(s) and');
  });

  it('never reports a retry with a variable its own function does not declare', () => {
    // open_picker reported note_retry "$name" where $name was tap_seeded_row's.
    // Under `set -u` the second attempt killed the leg instead of retrying, and
    // because it only runs on attempt > 1 no head ever showed it: run
    // 50594346329 died on "Add exercise did not open the picker (attempt 1)"
    // with nothing after it. The rule is checked across every helper.
    const helpers = [...script.matchAll(/^([a-z_]+)\(\) \{\n([\s\S]*?)^\}/gm)];
    expect(helpers.length).toBeGreaterThan(10);
    const offenders = helpers
      .filter(([, , body]) => /note_retry "\$name"/.test(body ?? ''))
      .filter(([, , body]) => !/^\s*local [^\n]*\bname\b/m.test(body ?? ''))
      .map(([, name]) => name);
    expect(offenders).toEqual([]);
  });

  it('keeps the read flag outside the subshell that reads the tree', () => {
    // dump() is always called as $(dump), so a variable it sets dies with the
    // subshell: on the first blind run the flag never escaped, every fail-fast
    // guard read 0, and the harness dumped ten times per step for nine steps.
    // The flag is a file for that reason, and this fails if it becomes a
    // variable again.
    expect(script).toContain('READ_BROKEN_FILE=');
    expect(script).toContain('read_broken()');
    expect(script).not.toMatch(/^\s*READ_BROKEN=/m);
    const dump = script.slice(
      script.indexOf('dump() {'),
      script.indexOf('# Cached bounds'),
    );
    expect(dump).toContain('> "$READ_BROKEN_FILE"');
  });

  it('fails the leg when a promised frame was not shot', () => {
    // The runtime half lives in the script; this proves the comparison it runs
    // is the one that names the missing frame.
    expect(script).toContain('frames this leg promises but did not shoot');
    expect(script).toContain('frames shot but not in the manifest');
  });
});
