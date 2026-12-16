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
  .filter((line) => line.includes('check-captures.mjs captures'));

describe('the capture workflow can actually be run', () => {
  it('declares a trigger that fires before the default branch', () => {
    expect(WORKFLOW).toMatch(/^ {2}pull_request:/m);
    expect(WORKFLOW).toMatch(/^ {2}workflow_dispatch:/m);
  });

  it('scopes the pull request trigger to the tree that can change a screen', () => {
    expect(WORKFLOW).toContain("'apps/mobile/**'");
  });

  it('runs the capture script rather than an inline multi-line script', () => {
    expect(WORKFLOW).toContain('bash scripts/capture-screens.sh');
  });

  it('captures and checks the same screen set', () => {
    expect(listingInvocations.length).toBe(1);
    expect(gateInvocations.length).toBe(1);
    const scope = (line: string) => line.includes('--allow-auth');
    expect(scope(listingInvocations[0])).toBe(scope(gateInvocations[0]));
  });

  it('fails on a missing capture rather than listing what is there', () => {
    expect(gateInvocations[0]).not.toContain('--list-screens');
    expect(listingInvocations[0]).toContain('--list-screens');
  });
});
