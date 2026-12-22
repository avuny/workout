#!/usr/bin/env node
/**
 * Hermes globals check (#186): mobile code must not reach for a global the
 * device's JS engine does not ship.
 *
 * Node and Jest have these; Hermes does not. The whole verification chain -
 * typecheck, unit, lint, build - runs where they exist, so a file that uses one
 * passes everything and throws on a release build. Two of them have already
 * cost days: `crypto.randomUUID` (a custom exercise that silently did nothing,
 * #225) and `Intl.PluralRules` (a TypeError on render that reached dev with 584
 * green tests).
 *
 * The check is an allowlist, not a lint rule per API. `HERMES_HAS` names the
 * members Hermes actually ships for the namespaces that have trapped us; a
 * member that is not in it fails when mobile code names it. `NODE_ONLY` is the
 * short list of namespaced-off globals with the same shape. It is deliberately
 * not exhaustive - a list nobody maintains is worth less than one that stays
 * true.
 *
 * Two ways to satisfy it:
 *   1. do not use the global; or
 *   2. feature-test it on a local first, which is what `newLocalId` in
 *      apps/mobile/src/features/exercises/lib/custom-exercise.ts does:
 *        const c = globalThis.crypto as Crypto | undefined;
 *        if (c?.randomUUID) return c.randomUUID();
 *      The check flags the direct chain `crypto.randomUUID`, not a guarded call
 *      through a local - that is the escape hatch, and it is visible in review.
 *
 * Usage:
 *   node scripts/check-hermes-globals.mjs             scan the mobile source
 *   node scripts/check-hermes-globals.mjs --self-test prove it can fail
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SCAN_ROOTS = ['apps/mobile/src', 'apps/mobile/app', 'apps/mobile/components'];
const FIXTURES = 'scripts/fixtures/hermes-globals';

/**
 * What Hermes ships, for the namespaces that have bitten us. A member absent
 * from this table is treated as absent on the device.
 *
 * Intl: Hermes on Android exposes the platform ICU through these four only.
 * crypto: Hermes ships no `crypto` global at all, and React Native adds none -
 * hence the empty list.
 */
const HERMES_HAS = {
  Intl: ['getCanonicalLocales', 'Collator', 'DateTimeFormat', 'NumberFormat'],
  crypto: [],
};

/**
 * Namespaced-off globals Hermes does not provide, with the reason, because the
 * message is what a person reads at 2am.
 */
const NODE_ONLY = {
  structuredClone: 'Hermes has no structuredClone; use JSON round-trip or a helper.',
  TextEncoder: 'Hermes has no TextEncoder; use a polyfill or a library.',
  TextDecoder: 'Hermes has no TextDecoder; use a polyfill or a library.',
  Buffer: 'Hermes has no Buffer; that is a Node global.',
};

/** Blank out comments and string contents so prose cannot false-positive. */
function stripCommentsAndStrings(source) {
  let out = '';
  let i = 0;
  while (i < source.length) {
    const pair = source.slice(i, i + 2);
    if (pair === '//') {
      while (i < source.length && source[i] !== '\n') {
        out += ' ';
        i += 1;
      }
    } else if (pair === '/*') {
      while (i < source.length && source.slice(i, i + 2) !== '*/') {
        out += source[i] === '\n' ? '\n' : ' ';
        i += 1;
      }
      out += '  ';
      i += 2;
    } else if (source[i] === "'" || source[i] === '"' || source[i] === '`') {
      const quote = source[i];
      out += ' ';
      i += 1;
      while (i < source.length && source[i] !== quote) {
        if (source[i] === '\\') {
          out += ' ';
          i += 1;
        }
        out += source[i] === '\n' ? '\n' : ' ';
        i += 1;
      }
      out += ' ';
      i += 1;
    } else {
      out += source[i];
      i += 1;
    }
  }
  return out;
}

function lineOf(source, index) {
  return source.slice(0, index).split('\n').length;
}

/**
 * Every violation in one file's source: `{ line, name, reason }`.
 *
 * Exported so the self-test drives the same code the scan does. A check whose
 * failing case runs through a different path than its passing case proves
 * nothing about the check that runs in CI.
 */
/**
 * Does this file bind the name itself? A local called `crypto` is not the
 * global, and flagging it would teach people to turn the check off.
 */
function hasLocalBinding(clean, name) {
  const declaration = new RegExp(
    `(?:^|[^\\w$.])(?:const|let|var|function|class)\\s+${name}\\b`,
  );
  const imported = new RegExp(`import[^;]*\\b${name}\\b`);
  return declaration.test(clean) || imported.test(clean);
}

export function findViolations(source) {
  const clean = stripCommentsAndStrings(source);
  const found = [];

  for (const [namespace, allowed] of Object.entries(HERMES_HAS)) {
    if (hasLocalBinding(clean, namespace)) continue;
    const re = new RegExp(`\\b${namespace}\\.([A-Za-z_$][\\w$]*)`, 'g');
    for (const match of clean.matchAll(re)) {
      const member = match[1];
      if (allowed.includes(member)) continue;
      found.push({
        line: lineOf(clean, match.index),
        name: `${namespace}.${member}`,
        reason: `Hermes does not ship ${namespace}.${member}.`,
      });
    }
  }

  for (const [name, reason] of Object.entries(NODE_ONLY)) {
    // A bare reference: not a property access on something else, and not an
    // object key or a declaration.
    const re = new RegExp(`(?<![.\\w$])${name}\\b(?!\\s*:)`, 'g');
    for (const match of clean.matchAll(re)) {
      found.push({ line: lineOf(clean, match.index), name, reason });
    }
  }

  return found;
}

function sourceFiles(dir) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) {
      if (entry !== 'node_modules') out.push(...sourceFiles(path));
    } else if (/\.(ts|tsx)$/.test(entry) && !/\.test\.(ts|tsx)$/.test(entry)) {
      // Test files run in Node and never ship in the bundle, so a Buffer or a
      // structuredClone there is not the defect this check exists for. The
      // first run of this check found 27 of them and no real ones, which is
      // exactly the noise that gets a check switched off.
      out.push(path);
    }
  }
  return out;
}

function scan() {
  const failures = [];
  for (const scanRoot of SCAN_ROOTS) {
    for (const file of sourceFiles(join(root, scanRoot))) {
      const source = readFileSync(file, 'utf8');
      for (const violation of findViolations(source)) {
        failures.push({ file: relative(root, file), ...violation });
      }
    }
  }
  return failures;
}

function report(failures) {
  for (const failure of failures) {
    console.error(
      `${failure.file}:${failure.line}  ${failure.name} - ${failure.reason}`,
    );
  }
  console.error(
    `\n${failures.length} Hermes-absent global${failures.length === 1 ? '' : 's'} in mobile source. ` +
      'Either stop using it, or feature-test it on a local first - see the header of this script.',
  );
}

/**
 * The failing case, run on every CI pass so it cannot rot: two files that use
 * the two globals that have already cost days must fail, and two files that
 * handle them correctly must pass.
 */
function selfTest() {
  const cases = [
    { file: 'violation-crypto.ts', expect: ['crypto.randomUUID'] },
    { file: 'violation-intl.ts', expect: ['Intl.PluralRules'] },
    { file: 'guarded-local.ts', expect: [] },
    { file: 'shadowed-local.ts', expect: [] },
  ];
  let failed = false;
  for (const testCase of cases) {
    const path = join(root, FIXTURES, testCase.file);
    const found = [
      ...new Set(findViolations(readFileSync(path, 'utf8')).map((v) => v.name)),
    ];
    const ok =
      found.length === testCase.expect.length &&
      testCase.expect.every((name) => found.includes(name));
    console.log(
      `${ok ? 'ok  ' : 'FAIL'} ${testCase.file}: ` +
        (found.length ? found.join(', ') : 'no violations') +
        (ok ? '' : ` (expected ${testCase.expect.join(', ') || 'none'})`),
    );
    if (!ok) failed = true;
  }
  if (failed) {
    console.error(
      '\nThe self-test failed: the check does not catch what it exists to catch, ' +
        'or it flags code that handles the global correctly. Both are fatal - ' +
        'a check that cannot fail on the known defect is decoration.',
    );
    process.exit(1);
  }
  console.log('\nself-test: the check fails on both known globals and passes the guarded forms');
}

if (process.argv.includes('--self-test')) {
  selfTest();
} else {
  const failures = scan();
  if (failures.length) {
    report(failures);
    process.exit(1);
  }
  console.log(
    `hermes-globals: ${SCAN_ROOTS.join(', ')} name no Hermes-absent global`,
  );
}
