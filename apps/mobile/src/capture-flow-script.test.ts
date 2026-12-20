import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The create-flow harness (#241) against a stubbed device.
 *
 * `capture-create-flows.sh` drives the two create forms and a logged session,
 * and every failure it has had came from what it believed about a screen: a
 * dump that failed read as a missing control, a retry absorbed a real defect, a
 * cached coordinate from the previous screen became a tap on the next one. So
 * it gets a device to fail against rather than a code read, the way
 * capture-screens.sh does.
 *
 * The stub answers adb, holds one screen at a time, and can be told to go
 * unreadable (`root-only`), to be readable but without the control (`missing`),
 * to go blind after the first tap (`blind-after-tap`), or to make a chip press
 * land only on the second try (`chips-retry`). Everything a leg would touch on
 * a device - uiautomator, logcat, the IME, screencap - is stubbed; no device and
 * no network are involved.
 */
const REPO = join(__dirname, '../../..');

type FlowMode =
  | 'happy'
  | 'root-only'
  | 'missing'
  | 'blind-after-tap'
  | 'chips-retry'
  | 'focus-swallow'
  | 'focus-stuck';

type FlowOptions = {
  mode?: FlowMode;
  stages?: string;
};

const ROOT =
  '<node index="0" text="" class="android.widget.FrameLayout" bounds="[0,0][1080,2400]">';

// Every screen carries at least three nodes: a one-node tree is not evidence
// about a screen, and the harness throws one away and re-dumps (MIN_NODES=3).
const listTree = (withCreate: boolean) =>
  `<?xml version="1.0" encoding="UTF-8" standalone="yes" ?><hierarchy rotation="0">${ROOT}` +
  `<node index="0" text="" resource-id="exercises-search" class="android.widget.EditText" bounds="[40,100][600,160]" />` +
  `<node index="1" text="Bench Press" class="android.widget.TextView" bounds="[40,300][600,360]" />` +
  (withCreate
    ? `<node index="2" text="New custom exercise" resource-id="exercises-create" class="android.widget.TextView" bounds="[40,700][600,760]" />`
    : `<node index="2" text="Cable Row" class="android.widget.TextView" bounds="[40,400][600,460]" />`) +
  `<node index="3" text="Squat" class="android.widget.TextView" bounds="[40,500][600,560]" /></node></hierarchy>`;

// After a save the list holds the new row AND the search field still holds the
// name, which is the trap the harness's row check has to survive.
const savedTree = () =>
  `<?xml version="1.0" encoding="UTF-8" standalone="yes" ?><hierarchy rotation="0">${ROOT}` +
  `<node index="0" text="Probe Cable Row" resource-id="exercises-search" class="android.widget.EditText" bounds="[40,100][600,160]" />` +
  `<node index="1" text="Probe Cable Row" class="android.widget.TextView" bounds="[40,300][600,360]" />` +
  `<node index="2" text="New custom exercise" resource-id="exercises-create" class="android.widget.TextView" bounds="[40,700][600,760]" /></node></hierarchy>`;

const FORM =
  `<?xml version="1.0" encoding="UTF-8" standalone="yes" ?><hierarchy rotation="0">${ROOT}` +
  `<node index="0" text="@NAME@" resource-id="custom-exercise-name" class="android.widget.EditText" focused="@FOCUS@" bounds="[40,200][1000,280]" />` +
  `<node index="1" text="None" resource-id="chip-equipment-none" class="android.widget.Button" selected="@S1@" bounds="[40,400][300,460]" />` +
  `<node index="2" text="Abdominals" resource-id="chip-primary-muscle-abdominals" class="android.widget.Button" selected="@S2@" bounds="[40,480][300,540]" />` +
  `<node index="3" text="Weight and reps" resource-id="chip-type-weight-reps" class="android.widget.Button" selected="@S3@" bounds="[40,560][300,620]" />` +
  `<node index="4" text="Save" resource-id="custom-exercise-save" enabled="@EN@" class="android.widget.Button" bounds="[40,900][600,960]" />` +
  `<node index="5" text="" resource-id="custom-exercise-form" class="android.widget.ScrollView" focused="@FORMFOCUS@" bounds="[0,0][1080,2400]" /></node></hierarchy>`;

const APP_LOG = [
  '[workout] strip: sets=0/0 volume=0 kg',
  '[workout] set: weight=80 reps=12',
].join('\n');

function stubFlowAdb(bin: string, mode: FlowMode): void {
  const path = join(bin, 'adb');
  const state = join(bin, 'state');
  mkdirSync(state, { recursive: true });
  writeFileSync(join(state, 'form.xml'), FORM);

  const script = `#!/usr/bin/env bash
# A device that answers the way the emulator does, one screen at a time.
S='${state}'
mode='${mode}'
need=1
[ "$mode" = chips-retry ] && need=2
count() { c="$(wc -c < "$1" 2>/dev/null | tr -d ' ')"; echo "\${c:-0}"; }
sel() { [ "$(count "$S/$1")" -ge "$need" ] && echo true || echo false; }
tree() {
  if [ "$mode" = root-only ] || { [ "$mode" = blind-after-tap ] && [ -f "$S/tapped" ]; }; then
    # One node: the screen is there and cannot be read. This is the shape run
    # 50538634759 returned for every dump.
    printf '%s' '<?xml version="1.0" encoding="UTF-8" standalone="yes" ?><hierarchy rotation="0">${ROOT}</node></hierarchy>'
    return
  fi
  if [ -f "$S/saved" ]; then
    printf '%s' '${savedTree()}'
    return
  fi
  if [ -f "$S/form" ]; then
    name="$(cat "$S/typed.txt" 2>/dev/null || true)"
    ft="$(count "$S/field-taps")"
    focus=false
    formfocus=false
    case "$mode" in
      # The first tap on the field is swallowed by the keyboard closing.
      focus-swallow) [ "$ft" -ge 2 ] && focus=true ;;
      # The field never takes focus; the screen itself holds it, which is what a
      # tap eaten by a blur looks like from the tree.
      focus-stuck) formfocus=true ;;
      *) [ "$ft" -ge 1 ] && focus=true ;;
    esac
    s1="$(sel chip-equipment)"
    s2="$(sel chip-muscle)"
    s3="$(sel chip-type)"
    en=false
    [ "$s1" = true ] && [ "$s2" = true ] && [ "$s3" = true ] && en=true
    sed -e "s|@NAME@|$name|" -e "s|@S1@|$s1|" -e "s|@S2@|$s2|" \\
        -e "s|@S3@|$s3|" -e "s|@EN@|$en|" -e "s|@FOCUS@|$focus|" \
        -e "s|@FORMFOCUS@|$formfocus|" "$S/form.xml"
    return
  fi
  if [ "$mode" = missing ]; then
    printf '%s' '${listTree(false)}'
  else
    printf '%s' '${listTree(true)}'
  fi
}
case "$*" in
  *"wm size"*) echo "Physical size: 1080x2400" ;;
  *force-stop*) : ;;
  *"am start"*) echo "Status: ok" ;;
  *"uiautomator dump"*) echo "UI hierchary dumped to: /sdcard/window.xml" ;;
  *"cat /sdcard/window.xml"*) echo "dump" >> "$S/dumps.log"; tree ;;
  *"dumpsys window"*) echo "  mCurrentFocus=Window{abc u0 com.avuny.workout/.MainActivity}"; echo "  mResumedActivity: ActivityRecord{t12 u0 com.avuny.workout/.MainActivity t12}" ;;
  *"dumpsys input_method"*) echo "  mInputShown=true" ;;
  *"settings get"*) echo "com.avuny.workout/.A11yService" ;;
  *"dumpsys activity top"*) echo "  mID=exercises-create bounds=[40,700][600,760]" ;;
  *"uiautomator events"*) echo "AccessibilityEvent" ;;
  *logcat*) printf '%s\\n' '${APP_LOG}' ;;
  *"input tap"*) echo "$*" >> "$S/taps.log"
    case "$*" in
      *"320 730"*) touch "$S/form" ;;
      *"320 930"*) touch "$S/saved" ;;
      *"520 240"*) printf 'x' >> "$S/field-taps" ;;
      *"170 430"*) printf 'x' >> "$S/chip-equipment" ;;
      *"170 510"*) printf 'x' >> "$S/chip-muscle" ;;
      *"170 590"*) printf 'x' >> "$S/chip-type" ;;
    esac
    touch "$S/tapped" ;;
  # One character per call, the way the harness types, and the device is literal
  # about it: a "%" is a percent and an "s" is an s. A space only ever arrives as
  # the space key, which is the bug this models (#271, run 50592166739).
  *"input text "*) last=""; for a in "$@"; do last="$a"; done
    printf '%s' "$last" >> "$S/typed.txt" ;;
  *"input keyevent 62"*) printf ' ' >> "$S/typed.txt" ;;
  # The harness sends eight deletes to clear the field before a retry; the stub
  # clears it outright.
  *"input keyevent 67"*) : > "$S/typed.txt" ;;
  *screencap*) printf '\\x89PNG\\r\\n\\x1a\\n'; head -c 1024 /dev/zero ;;
  *) cat > /dev/null 2>&1 || true ;;
esac
`;
  writeFileSync(path, script);
  chmodSync(path, 0o755);
}

function runFlow(locale: string, scheme: string, options: FlowOptions = {}) {
  const work = mkdtempSync(join(tmpdir(), 'flow-'));
  const bin = join(work, 'bin');
  const out = join(work, 'out');
  mkdirSync(bin);
  mkdirSync(out);
  stubFlowAdb(bin, options.mode ?? 'happy');
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    PATH: `${bin}:${process.env.PATH}`,
    OUT_DIR: out,
    CAPTURE_SETTLE_SECONDS: '0',
    CAPTURE_POLL_SECONDS: '0',
    CAPTURE_TICK_SECONDS: '0',
    CAPTURE_FILL_SETTLE_SECONDS: '0',
    STAGES: options.stages ?? 'exercises',
  };
  const exec = () => {
    const result = spawnSync(
      'bash',
      ['scripts/capture-create-flows.sh', locale, scheme],
      { cwd: REPO, env, encoding: 'utf8' },
    );
    return {
      code: result.status ?? 1,
      stdout: result.stdout ?? '',
      stderr: result.stderr ?? '',
    };
  };
  return { exec, out, bin, state: join(bin, 'state') };
}

// spawnSync rather than execFileSync: a red leg is the expected outcome for most
// of these, and a green one still has to hand back the retry list it printed.

describe('the create-flow harness distinguishes a missing control from a blind one', () => {
  it('fails fast and says the screen cannot be read when every dump is root-only', () => {
    const run = runFlow('en', 'light', { mode: 'root-only' });
    const { code, stderr } = run.exec();

    expect(code).not.toBe(0);
    // The read failure is named as a read failure...
    expect(stderr).toContain('the harness cannot read the screen');
    // ...with the two diagnostics that decide whether it is the app or the
    // harness, and the id is never reported as missing.
    expect(stderr).toContain('mCurrentFocus');
    expect(stderr).toContain('enabled accessibility services');
    expect(stderr).toContain('com.avuny.workout/.A11yService');
    expect(stderr).not.toContain("no control with testID 'exercises-create'");
    // Fail fast: two dumps per read, not ten steps each reporting the same
    // missing control. Nine steps wearing one failure's name cost a leg.
    const dumps = readFileSync(join(run.state, 'dumps.log'), 'utf8')
      .split('\n')
      .filter(Boolean).length;
    expect(dumps).toBeLessThanOrEqual(6);
  });

  it('reports a control that is genuinely absent from a readable screen', () => {
    const run = runFlow('en', 'light', { mode: 'missing' });
    const { code, stderr } = run.exec();

    expect(code).not.toBe(0);
    expect(stderr).toContain(
      "no control with testID 'exercises-create' on screen",
    );
    expect(stderr).not.toContain('the harness cannot read the screen');
    // A readable tree that lacks the control is not a stale dump, so the
    // freshness probe never has to run.
    expect(stderr).not.toContain('the dump is stale');
  });

  it('stops rather than guessing a coordinate it never saw', () => {
    const run = runFlow('en', 'light', { mode: 'blind-after-tap' });
    const { code, stderr } = run.exec();

    expect(code).not.toBe(0);
    // The field was never on a readable screen, so there is no cached centre to
    // tap: the harness says unverified, which is not the same as missing.
    expect(stderr).toContain('unverified rather than empty');
    const taps = readFileSync(join(run.state, 'taps.log'), 'utf8');
    // The one tap is the create button it saw; nothing was tapped where the
    // name field might have been.
    expect(taps.trim().split('\n')).toEqual(['shell input tap 320 730']);
  });
});

describe('the create-flow harness types into the field that has focus', () => {
  it('retries a focusing tap the blur swallowed, and reports the retry', () => {
    const run = runFlow('en', 'light', { mode: 'focus-swallow' });
    const { code, stderr } = run.exec();

    expect(code).toBe(0);
    expect(stderr).toContain("'focus custom-exercise-name' needed 2 attempts");
    expect(readFileSync(join(run.out, '.retries-en-light'), 'utf8')).toContain(
      'focus custom-exercise-name',
    );
  });

  it('names the field that actually holds focus instead of an empty one', () => {
    // The failure this replaces: "the field reads '' after typing", which cannot
    // tell a swallowed tap from a stuck focus from a field that drops input.
    const run = runFlow('en', 'light', { mode: 'focus-stuck' });
    const { code, stderr } = run.exec();

    expect(code).not.toBe(0);
    expect(stderr).toContain(
      "'custom-exercise-name' never took focus after 3 taps; the focused node is 'custom-exercise-form'",
    );
    expect(stderr).not.toContain("reads '' after typing");
  });
});

describe('the create-flow harness reports a retry instead of absorbing it', () => {
  it('records a chip press that only landed on the second try', () => {
    const run = runFlow('en', 'light', { mode: 'chips-retry' });
    const { code, stderr } = run.exec();

    expect(code).toBe(0);
    // The retry is in the log as a retry...
    expect(stderr).toContain("'equipment' needed 2 attempts");
    // ...and in the evidence beside the frames, so a reader of the run cannot
    // mistake this leg for a clean one.
    const retries = readFileSync(join(run.out, '.retries-en-light'), 'utf8');
    expect(retries).toContain('equipment');
  });

  it('types a space as a space, not as the escape it uses internally', () => {
    // The harness escapes " " to "%s" and then types one character per call, so
    // the escape reached the device literally: 'Probe%sCable%sRow' in run
    // 50592166739, read back honestly and failing every create form.
    const run = runFlow('en', 'light', { mode: 'happy' });
    const { code, stdout } = run.exec();

    expect(code).toBe(0);
    // The read-back is printed on the success path, so it is on stdout.
    expect(stdout).toContain("the field custom-exercise-name reads 'Probe Cable Row'");
    expect(stdout).not.toContain('%s');
  });

  it('leaves the retry list empty on a clean run', () => {
    const run = runFlow('en', 'light', { mode: 'happy' });
    const { code } = run.exec();

    expect(code).toBe(0);
    expect(
      readFileSync(join(run.out, '.retries-en-light'), 'utf8').trim(),
    ).toBe('');
  });
});

describe('the create-flow harness runs one stage alone', () => {
  it('shoots only the frames of the stage it was given', () => {
    const run = runFlow('en', 'light', { mode: 'happy', stages: 'exercises' });
    const { code, stdout } = run.exec();

    expect(code).toBe(0);
    expect(stdout).not.toContain('create-workout (en/light)');
    expect(stdout).not.toContain('log-workout (en/light)');
    const frames = readFileSync(join(run.out, '.frames-en-light'), 'utf8')
      .split('\n')
      .filter(Boolean);
    expect(frames).toEqual([
      'exercises-before',
      'create-exercise-form',
      'create-exercise-filled',
      'create-exercise',
    ]);
  });

  it('refuses an unknown stage name instead of running nothing', () => {
    const run = runFlow('en', 'light', {
      mode: 'happy',
      stages: 'exercises log-sesion',
    });
    const { code, stderr } = run.exec();

    expect(code).toBe(2);
    expect(stderr).toContain("unknown stage 'log-sesion'");
  });
});
