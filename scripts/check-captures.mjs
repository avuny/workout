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
 */
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const dir = resolve(process.argv[2] ?? 'captures');
const allowAuth = process.argv.includes('--allow-auth');
const listScreens = process.argv.includes('--list-screens');
const manifest = JSON.parse(readFileSync('apps/mobile/captures/manifest.json', 'utf8'));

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

const missing = wanted.filter((w) => !existsSync(join(dir, w.file)));
const skipped = manifest.screens.filter((s) => allowAuth && s.requiresAuth).map((s) => s.id);

console.log(`captures dir: ${dir}`);
console.log(`expected: ${wanted.length} (${manifest.locales.join('/')} x ${manifest.schemes.join('/')})`);
console.log(`present: ${wanted.length - missing.length}`);
if (skipped.length) console.log(`skipped (requiresAuth): ${skipped.join(', ')}`);

if (missing.length) {
  console.error(`\nMISSING ${missing.length} capture(s):`);
  for (const m of missing) console.error(`  ${m.file}  (screen ${m.screen}, ${m.locale}, ${m.scheme})`);
  process.exit(1);
}
console.log('\nall expected captures present');
