import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The capture gate is only worth having if it can run, and only honest if the
 * set it checks is the set the job captured.
 *
 * It shipped dispatch-only, and dispatch cannot reach a workflow that is not on
 * the default branch, so the gate was unreachable until `main` had it, and
 * `main` only receives it through the gate. That is a guarantee in a comment
 * with nothing that fails when it stops being true, which is the defect this
 * file closes:
 *
 * 1. No trigger that can fire before `main` means nobody can prove the gate.
 * 2. If the capture job lists screens with one scope and the gate checks with
 *    another, the run is green and the set is wrong.
 * 3. The gate must not list screens instead of checking them.
 */
const WORKFLOW = readFileSync(
  join(__dirname, '../../../.github/workflows/android-captures.yml'),
  'utf8',
);

const SCRIPT_PATH = join(__dirname, '../../../scripts/capture-screens.sh');
const SCRIPT = readFileSync(SCRIPT_PATH, 'utf8');
// The bounded retry that used to sit in the workflow as a multi-line loop. It
// cannot live there: the emulator action runs `script:` line by line, so the
// loop arrived as its first line alone and every leg died on a shell syntax
// error. It lives in a script file now, and the guard follows it there.
const RETRY_SCRIPT = readFileSync(join(__dirname, '../../../scripts/capture-with-retry.sh'), 'utf8');

/**
 * The capture side moved into a script because the runner executes `script:`
 * line by line, so the inline multi-line `if ... fi` arrived as a dangling `if`
 * and every matrix leg died after the APK had installed. The scope check now
 * compares the script's listing with the workflow's gate.
 */
const listingInvocations = SCRIPT.split('\n').filter((line) =>
  line.includes('check-captures.mjs'),
);
const gateInvocations = WORKFLOW.split('\n')
  .map((line) => line.trim())
  .filter((line) => line.startsWith('run: node scripts/check-captures.mjs'));
// The small-device job's slice of the workflow, from its job key to the gate
// job, so its matrix can be asserted without matching the tall job's.
const smallJob = WORKFLOW.slice(
  WORKFLOW.indexOf('\n  capture-small:'),
  WORKFLOW.indexOf('\n  gate:'),
);

describe('the capture workflow can actually be run', () => {
  it('declares a trigger that fires before the default branch', () => {
    expect(WORKFLOW).toMatch(/^ {2}pull_request:/m);
    expect(WORKFLOW).toMatch(/^ {2}workflow_dispatch:/m);
  });

  it('scopes the pull request trigger to the tree that can change a screen', () => {
    expect(WORKFLOW).toContain("'apps/mobile/**'");
  });

  it('runs the capture script rather than an inline multi-line script', () => {
    // One line calling a repo script, because the action executes `script:`
    // line by line. No `script: |` block may come back: that shape is what
    // failed five legs in 80 seconds each on run 49775085941.
    // A pattern, not a filename: the guard is against an inline script, and
    // pinning one name means the next rename fails the suite for no reason.
    expect(WORKFLOW).toMatch(/script: bash scripts\/capture-[a-z-]+\.sh/);
    expect(WORKFLOW).not.toMatch(/script: \|/);
    // The retry loop belongs inside the script, where a shell sees the whole
    // thing, and it must still be the capture script it retries.
    expect(RETRY_SCRIPT).toMatch(/bash scripts\/capture-screens\.sh/);
    expect(RETRY_SCRIPT).toContain('for attempt in 1 2; do');
  });

  it('captures and checks the same screen set', () => {
    expect(listingInvocations.length).toBe(1);
    // Two gated sets since #136: the tall captures and the small-device
    // captures, each checked in its own directory with the same scope the
    // capture script listed with.
    expect(gateInvocations.length).toBe(2);
    // No --allow-auth anywhere (#155): the signed-in screens are captured
    // behind a seeded guest session and gated like the rest, so a scope flag
    // creeping back into any invocation silently un-gates the tabs.
    for (const line of [...gateInvocations, listingInvocations[0]]) {
      expect(line).not.toContain('--allow-auth');
    }
    // Assert the invocation and its argument, not the literal line
    // (coordinator ruling 7809950713): pinning the exact string, down to a
    // trailing space, broke on a correct edit and taught editing the test
    // to match the code. What matters is which directory each gate checks.
    expect(gateInvocations[0]).toMatch(/check-captures\.mjs\s+captures(\s|$)/);
    expect(gateInvocations[1]).toMatch(/check-captures\.mjs\s+captures-small(\s|$)/);
    // The guest segment frames are tall-only (#153): the tall gate expects
    // them, the small gate skips only them. Swapping the flag would un-gate
    // the segment frames where they exist and demand them where they cannot.
    expect(gateInvocations[0]).not.toContain('--skip-guest');
    expect(gateInvocations[1]).toContain('--skip-guest');
  });

  it('captures the small device in every locale and scheme (#136)', () => {
    // The small profile was en/light only, so a small-screen regression in
    // dark or Arabic was invisible to the gate. It runs the same matrix as
    // the tall set now, and this fails if it ever narrows back.
    expect(smallJob).toContain('locale: [en, ar]');
    expect(smallJob).toContain('scheme: [light, dark]');
    expect(smallJob).toContain(
      'script: bash scripts/capture-with-retry.sh "${{ matrix.locale }}" "${{ matrix.scheme }}" small',
    );
    expect(smallJob).toContain('name: small-device-${{ matrix.locale }}-${{ matrix.scheme }}');
    expect(WORKFLOW).not.toContain('small-device-en-light');
    // And the gate actually collects and checks that set, in a directory of
    // its own so small files cannot overwrite the tall ones they compare to.
    expect(WORKFLOW).toContain('pattern: small-device-*');
    expect(WORKFLOW).toContain('name: captures-small-all');
  });

  it('caches Gradle artifacts and retries only a resolution failure (#114)', () => {
    // A Maven 429 resolving the Gradle plugin classpath failed the apk job
    // before anything was captured, and capture/gate skipped behind it, so a
    // rate limit read as a missing screen. The cache keeps the resolve step
    // off the network; the retry is bounded to that failure class, so a
    // compile error still fails once with its own log.
    expect(WORKFLOW).toContain('actions/cache@v4');
    expect(WORKFLOW).toContain('~/.gradle/caches');
    expect(WORKFLOW).toContain('~/.gradle/wrapper');
    expect(WORKFLOW).toMatch(/key: gradle-\$\{\{ runner\.os \}\}-\$\{\{ hashFiles\(/);
    // Exactly two assemble attempts: the first, and one retry after backoff.
    const attempts = WORKFLOW.split('./gradlew assembleRelease').length - 1;
    expect(attempts).toBe(2);
    expect(WORKFLOW).toContain('sleep 30');
    expect(WORKFLOW).toMatch(/Could not \(GET\|resolve\|find\)/);
    expect(WORKFLOW).toContain('not retrying');
  });

  it('fails on a missing capture rather than listing what is there', () => {
    for (const gate of gateInvocations) {
      expect(gate).not.toContain('--list-screens');
    }
    expect(listingInvocations[0]).toContain('--list-screens');
  });
});
