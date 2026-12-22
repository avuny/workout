// Drift check for docs/ci-capture-tiers.md (#270 criterion 1).
//
// The tier table must not be able to drift from the workflows it
// describes: a table written once and then quietly stopping matching
// android-captures.yml is a document that lies about the system. This
// test reads the table and the three workflows together and fails when
// they disagree on trigger paths, job names, draft gating, matrix
// dimensions or the docs-only rule. It runs in ci.yml's change-tier job,
// which runs on every PR, so a docs-only PR cannot slip a stale table
// past it. No YAML library: the facts asserted are line-shaped in the
// workflow files, and a parser dependency for six facts is not worth it.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

const doc = read("docs/ci-capture-tiers.md");
const ci = read(".github/workflows/ci.yml");
const captures = read(".github/workflows/android-captures.yml");
const smoke = read(".github/workflows/capture-smoke.yml");

// Job ids of a workflow: two-space-indented keys under the top-level
// `jobs:` line, until the next top-level key.
function jobIds(workflow) {
  const lines = workflow.split("\n");
  const start = lines.indexOf("jobs:");
  assert.notEqual(start, -1, "workflow has no jobs: block");
  const ids = [];
  for (const line of lines.slice(start + 1)) {
    if (/^\S/.test(line)) break;
    const match = line.match(/^ {2}([a-z][a-z0-9-]*):\s*$/);
    if (match) ids.push(match[1]);
  }
  return ids;
}

// The `if:` line of one job, or null when the job has none. Job blocks
// start at two-space indent; the job's own keys sit at four.
function jobIf(workflow, job) {
  const lines = workflow.split("\n");
  const start = lines.indexOf(`  ${job}:`);
  assert.notEqual(start, -1, `job ${job} not found`);
  for (const line of lines.slice(start + 1)) {
    if (/^ {0,2}\S/.test(line)) break;
    const match = line.match(/^ {4}if: (.+)$/);
    if (match) return match[1];
  }
  return null;
}

test("captures trigger paths in the workflow are the paths the table names", () => {
  const pathsBlock = captures.match(/ {4}paths:\n((?: {6}- .+\n)+)/);
  assert.ok(pathsBlock, "android-captures.yml has no pull_request paths");
  const paths = [...pathsBlock[1].matchAll(/- '([^']+)'/g)].map((m) => m[1]);
  assert.deepEqual(paths, [
    "apps/mobile/**",
    ".github/workflows/android-captures.yml",
  ]);
  for (const path of paths) {
    assert.ok(doc.includes(`\`${path}\``), `table does not name path ${path}`);
  }
});

test("captures trigger types include ready_for_review, and the table says so", () => {
  const types = captures.match(/ {4}types: \[([^\]]+)\]/);
  assert.ok(types, "android-captures.yml has no pull_request types");
  for (const type of types[1].split(",").map((t) => t.trim())) {
    assert.ok(doc.includes(`\`${type}\``), `table does not name type ${type}`);
  }
});

test("every captures job is named in the table, and no other job set is claimed", () => {
  assert.deepEqual(jobIds(captures), [
    "apk",
    "capture",
    "capture-small",
    "supersession-note",
    "capture-harness",
    "gate",
  ]);
  for (const job of jobIds(captures)) {
    assert.ok(doc.includes(`\`${job}\``), `table does not name job ${job}`);
  }
});

test("draft gating: exactly apk, capture, capture-small and gate skip on drafts", () => {
  for (const job of ["apk", "capture", "capture-small", "gate"]) {
    assert.match(
      jobIf(captures, job) ?? "",
      /github\.event\.pull_request\.draft != true/,
      `${job} is not draft-gated in the workflow`,
    );
  }
  // capture-harness stays on drafts: cheap, device-free, catches a broken
  // capture script early. supersession-note runs on pull_request only.
  assert.equal(jobIf(captures, "capture-harness"), null);
  assert.match(jobIf(captures, "supersession-note") ?? "", /pull_request/);
  assert.match(doc, /`apk`, `capture`, `capture-small`, `gate` skipped while the PR is a draft/);
});

test("both capture matrices keep en/ar and light/dark, and the table says so", () => {
  const locales = [...captures.matchAll(/ {8}locale: \[([^\]]+)\]/g)].map((m) => m[1]);
  const schemes = [...captures.matchAll(/ {8}scheme: \[([^\]]+)\]/g)].map((m) => m[1]);
  assert.deepEqual(locales, ["en, ar", "en, ar"], "a matrix dropped a locale");
  assert.deepEqual(schemes, ["light, dark", "light, dark"], "a matrix dropped a scheme");
  assert.match(doc, /en\/ar × light\/dark/);
  // Small legs are render-only and never flow coverage (#270 criterion 5).
  assert.match(doc, /capture-small` legs are render-only/);
});

test("concurrency: cancel-in-progress is false and the table documents it", () => {
  assert.match(captures, /cancel-in-progress: false/);
  assert.match(doc, /`cancel-in-progress: false`/);
  assert.match(doc, /supersession-note/);
});

test("fast CI jobs and the docs-only rule match ci.yml", () => {
  assert.deepEqual(jobIds(ci), [
    "change-tier",
    "typecheck",
    "unit",
    "lint",
    "build",
    "api-generated",
  ]);
  for (const job of jobIds(ci)) {
    assert.ok(doc.includes(`\`${job}\``), `table does not name job ${job}`);
  }
  assert.match(ci, /grep -qvE '\^\(docs\/\|\.\*\\\.md\$\)'/);
  assert.ok(
    doc.includes("`^(docs/\\|.*\\.md$)`"),
    "table does not name the docs-only pattern",
  );
  // unit/lint/api-generated skip on a dev push; typecheck/build do not.
  for (const job of ["unit", "lint", "api-generated"]) {
    assert.match(jobIf(ci, job) ?? "", /refs\/heads\/dev/, `${job} dev-push rule changed`);
  }
  for (const job of ["typecheck", "build"]) {
    assert.doesNotMatch(jobIf(ci, job) ?? "", /refs\/heads\/dev/);
  }
});

test("smoke tier: ready_for_review only, one stage, never coverage", () => {
  assert.match(smoke, /types: \[ready_for_review\]/);
  assert.doesNotMatch(smoke, / {4}paths:/, "smoke gained a paths filter");
  assert.deepEqual(jobIds(smoke), ["capture-smoke"]);
  assert.ok(doc.includes("`capture-smoke`"));
  assert.match(doc, /smoke verdict is never coverage/);
});

test("every table row carries a reason, not just a tier label", () => {
  const rows = doc
    .split("\n")
    .filter((line) => line.startsWith("| ") && !line.startsWith("| Rule") && !line.startsWith("| ---"));
  assert.ok(rows.length >= 10, `expected at least 10 path-rule rows, found ${rows.length}`);
  for (const row of rows) {
    const cells = row
      .replaceAll("\\|", "\u0000")
      .split("|")
      .map((c) => c.trim())
      .filter(Boolean);
    assert.equal(cells.length, 5, `row does not have five cells: ${row.slice(0, 60)}`);
    assert.ok(
      cells[4].length >= 80,
      `row's reason is a label, not a reason: ${cells[0]}`,
    );
  }
});
