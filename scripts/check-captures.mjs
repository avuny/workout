#!/usr/bin/env node
/**
 * Fails when a screen in the manifest has no capture for a locale and scheme.
 *
 *   node scripts/check-captures.mjs <captures-dir> [--allow-auth]
 *
 * The capture job uploads `captures/<screen>-<locale>-<scheme>.png` per matrix
 * cell. This check is the gate that makes a missing capture red instead of
 * silent: it reads the manifest, lists what is absent, and exits non-zero.
 * `--allow-auth` skips screens marked `requiresAuth`, for the increment where
 * the job can only reach the pre-auth screens.
 *
 * Presence is not the same as evidence. A run where the app never launched
 * produced sixteen files of the emulator's launcher, each with a correct name,
 * and this gate passed them (#74). So the files are also hashed: two captures
 * that are byte-identical, or a set whose distinct images number fewer than the
 * screens asked for, is a failed gate rather than a green one.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = resolve(process.argv[2] ?? 'captures');
const allowAuth = process.argv.includes('--allow-auth');
const listScreens = process.argv.includes('--list-screens');
// Resolved from this script, not the caller's cwd: the workflow and the README
// both run from the repo root, and a gate that silently reads nothing is worse
// than no gate.
const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const manifest = JSON.parse(
  readFileSync(join(repoRoot, 'apps/mobile/captures/manifest.json'), 'utf8'),
);

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const MIN_BYTES = 1024;

/**
 * A capture counts only when it is a real PNG of plausible size. `adb exec-out
 * screencap > file` creates the file even when screencap failed or the device
 * was not ready, so existence alone would pass a blank capture, which is the
 * silent outcome this gate exists to make red.
 */
function captureProblem(path) {
  if (!existsSync(path)) return 'missing';
  const { size } = statSync(path);
  if (size === 0) return 'empty (0 bytes)';
  if (size < MIN_BYTES) return `too small (${size} bytes, expected >= ${MIN_BYTES})`;
  const head = readFileSync(path).subarray(0, 8);
  if (!head.equals(PNG_SIGNATURE)) return 'not a PNG (bad signature)';
  return null;
}

if (listScreens) {
  for (const screen of manifest.screens) {
    if (allowAuth && screen.requiresAuth) continue;
    console.log(`${screen.id}|${screen.deepLink}`);
  }
  process.exit(0);
}

const wanted = [];
for (const screen of manifest.screens) {
  if (allowAuth && screen.requiresAuth) continue;
  for (const locale of manifest.locales) {
    for (const scheme of manifest.schemes) {
      wanted.push({ file: `${screen.id}-${locale}-${scheme}.png`, screen: screen.id, locale, scheme });
    }
  }
}

const missing = wanted
  .map((w) => ({ ...w, problem: captureProblem(join(dir, w.file)) }))
  .filter((w) => w.problem !== null);
const skipped = manifest.screens.filter((s) => allowAuth && s.requiresAuth).map((s) => s.id);

console.log(`captures dir: ${dir}`);
console.log(`expected: ${wanted.length} (${manifest.locales.join('/')} x ${manifest.schemes.join('/')})`);
console.log(`present: ${wanted.length - missing.length}`);
if (skipped.length) console.log(`skipped (requiresAuth): ${skipped.join(', ')}`);

if (missing.length) {
  console.error(`\nMISSING ${missing.length} capture(s):`);
  for (const m of missing) console.error(`  ${m.file}  ${m.problem}  (screen ${m.screen}, ${m.locale}, ${m.scheme})`);
  process.exit(1);
}
/**
 * Content check, in two parts because they fail differently. Identical files
 * mean one image wearing several names, which is what the launcher produced.
 * Fewer distinct images than screens catches the same thing when the duplicates
 * are spread across locales or schemes rather than sitting side by side.
 */
const hashes = new Map();
for (const w of wanted) {
  const path = join(dir, w.file);
  if (!existsSync(path)) continue;
  const hash = createHash('sha256').update(readFileSync(path)).digest('hex');
  hashes.set(w.file, hash);
}
const byHash = new Map();
for (const [file, hash] of hashes) {
  byHash.set(hash, [...(byHash.get(hash) ?? []), file]);
}
const duplicateGroups = [...byHash.values()].filter((files) => files.length > 1);
const screensAsked = new Set(wanted.map((w) => w.screen)).size;
const distinctImages = byHash.size;

let contentFailed = false;
if (duplicateGroups.length) {
  contentFailed = true;
  console.error(`\nDUPLICATE captures: ${duplicateGroups.length} image(s) reused across files`);
  for (const files of duplicateGroups) console.error(`  ${files.join(' = ')}`);
}
if (distinctImages < screensAsked) {
  contentFailed = true;
  console.error(
    `\nDISTINCT IMAGES ${distinctImages} < SCREENS ${screensAsked}: the set cannot be one capture per screen`,
  );
}
console.log(`distinct images: ${distinctImages} of ${screensAsked} screens`);
if (contentFailed) process.exit(1);
console.log('\nall expected captures present, one distinct image per screen');
