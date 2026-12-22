#!/usr/bin/env node
/**
 * No-bypass check (#71, OpenAPI chain step 1): client apps talk to the
 * API only through the Orval generated client in src/api/. Any `fetch(`
 * call or `API_BASE_URL` import outside src/api/ fails, except the
 * pre-existing files named in api-bypass-allowlist.json.
 *
 * The allowlist only shrinks, mechanically:
 * - the entry count must equal recordedCount in the allowlist file, so
 *   adding an entry without recording it fails;
 * - recordedCount may never exceed MAX_ALLOWLIST_ENTRIES below (the
 *   count when the check landed), so adding an entry and bumping the
 *   recorded count fails too — lowering the ceiling as files migrate
 *   is welcome, raising it is a review-visible change to this file;
 * - a stale entry (file gone, or no longer bypassing) fails, so a
 *   migrated file cannot keep its exemption.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const MAX_ALLOWLIST_ENTRIES = 7;

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const scanRoots = [
  'apps/mobile/src',
  'apps/mobile/app',
  'apps/mobile/components',
  'apps/platform-admin/src',
];
const apiDirs = ['apps/mobile/src/api', 'apps/platform-admin/src/api'];

function sourceFiles(dir) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) {
      if (entry !== 'node_modules') out.push(...sourceFiles(path));
    } else if (/\.(ts|tsx)$/.test(entry)) {
      out.push(path);
    }
  }
  return out;
}

/** Blank out comments and string contents so prose cannot false-positive. */
function stripCommentsAndStrings(source) {
  let out = '';
  let i = 0;
  while (i < source.length) {
    const pair = source.slice(i, i + 2);
    if (pair === '//') {
      while (i < source.length && source[i] !== '\n') { out += ' '; i += 1; }
    } else if (pair === '/*') {
      while (i < source.length && source.slice(i, i + 2) !== '*/') {
        out += source[i] === '\n' ? '\n' : ' ';
        i += 1;
      }
      out += '  ';
      i += 2;
    } else if (source[i] === "'" || source[i] === '"' || source[i] === '`') {
      const quote = source[i];
      out += quote;
      i += 1;
      while (i < source.length && source[i] !== quote) {
        if (source[i] === '\\') { out += '  '; i += 2; continue; }
        out += source[i] === '\n' ? '\n' : ' ';
        i += 1;
      }
      out += quote;
      i += 1;
    } else {
      out += source[i];
      i += 1;
    }
  }
  return out;
}

const FETCH_CALL = /\bfetch\s*\(/;
const API_BASE_URL_IMPORT =
  /\b(?:import|export)\s+(?:type\s+)?\{[^}]*\bAPI_BASE_URL\b[^}]*\}\s+from\b|\{[^}]*\bAPI_BASE_URL\b[^}]*\}\s*=\s*(?:await\s+)?import\s*\(/;

function bypassKinds(source) {
  const code = stripCommentsAndStrings(source);
  const kinds = [];
  if (FETCH_CALL.test(code)) kinds.push('fetch(');
  if (API_BASE_URL_IMPORT.test(code)) kinds.push('API_BASE_URL import');
  return kinds;
}

const failures = [];

const allowlist = JSON.parse(readFileSync(join(root, 'scripts/api-bypass-allowlist.json'), 'utf-8'));
const allowed = allowlist.files;
if (!Array.isArray(allowed) || typeof allowlist.recordedCount !== 'number') {
  failures.push('scripts/api-bypass-allowlist.json must carry recordedCount and a files array');
} else {
  if (allowed.length !== allowlist.recordedCount) {
    failures.push(
      `allowlist has ${allowed.length} entries but recordedCount is ${allowlist.recordedCount}; ` +
        'the allowlist only shrinks — migrate the file onto the generated client instead of adding it',
    );
  }
  if (allowlist.recordedCount > MAX_ALLOWLIST_ENTRIES) {
    failures.push(
      `allowlist recordedCount ${allowlist.recordedCount} exceeds the ceiling of ` +
        `${MAX_ALLOWLIST_ENTRIES} set when the check landed; the allowlist only shrinks`,
    );
  }
  if (new Set(allowed).size !== allowed.length) {
    failures.push('allowlist contains duplicate entries');
  }
}

const violations = new Map();
for (const scanRoot of scanRoots) {
  for (const file of sourceFiles(join(root, scanRoot))) {
    const rel = relative(root, file);
    if (apiDirs.some((dir) => rel === dir || rel.startsWith(`${dir}/`))) continue;
    const kinds = bypassKinds(readFileSync(file, 'utf-8'));
    if (kinds.length > 0) violations.set(rel, kinds);
  }
}

for (const [file, kinds] of violations) {
  if (!allowed.includes(file)) {
    failures.push(`${file}: ${kinds.join(' + ')} outside src/api/ — use the generated client`);
  }
}
for (const file of allowed) {
  if (!existsSync(join(root, file))) {
    failures.push(`${file}: allowlisted but missing — remove the stale entry and lower recordedCount`);
  } else if (!violations.has(file)) {
    failures.push(`${file}: allowlisted but no longer bypasses — remove the entry and lower recordedCount`);
  }
}

if (failures.length > 0) {
  console.error('api:no-bypass FAILED');
  for (const failure of failures) console.error(`  ${failure}`);
  process.exit(1);
}
console.log(
  `api:no-bypass OK — no fetch(/API_BASE_URL import outside src/api/ ` +
    `except ${allowed.length} allowlisted file(s)`,
);
