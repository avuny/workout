import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * `scripts/check-captures.mjs` is the gate that decides whether a capture run
 * counts. It used to compare filenames only, so sixteen screenshots of the
 * emulator's launcher — five distinct images — passed as sixteen screens (#74).
 * These assertions pin the two content rules that make that red: no image may
 * appear under two names, and the set must carry at least as many distinct
 * images as there are screens.
 */
const REPO = join(__dirname, '../../..');

const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.alloc(2048),
]);

function png(tag: string): Buffer {
  const body = Buffer.from(PNG);
  body.write(tag, 8, 'utf8');
  return body;
}

const SCREENS = ['sign-in', 'sign-up', 'forgot-password', 'verify-email'];
const LOCALES = ['en', 'ar'];
const SCHEMES = ['light', 'dark'];

function dirWith(builder: (screen: string, locale: string, scheme: string) => Buffer): string {
  const dir = mkdtempSync(join(tmpdir(), 'gate-'));
  for (const screen of SCREENS) {
    for (const locale of LOCALES) {
      for (const scheme of SCHEMES) {
        writeFileSync(join(dir, `${screen}-${locale}-${scheme}.png`), builder(screen, locale, scheme));
      }
    }
  }
  return dir;
}

function gate(dir: string): { ok: boolean; out: string } {
  try {
    const out = execFileSync('node', ['scripts/check-captures.mjs', dir, '--allow-auth'], {
      cwd: REPO,
      stdio: 'pipe',
      encoding: 'utf8',
    });
    return { ok: true, out };
  } catch (error) {
    const e = error as { stdout?: string; stderr?: string };
    return { ok: false, out: `${e.stdout ?? ''}${e.stderr ?? ''}` };
  }
}

describe('the capture gate checks content, not just filenames', () => {
  it('passes sixteen distinct images', () => {
    const { ok, out } = gate(dirWith((s, l, c) => png(`${s}-${l}-${c}`)));
    expect(out).toContain('distinct images: 16 of 4 screens');
    expect(ok).toBe(true);
  });

  it('fails when one image is reused across files', () => {
    // The launcher case: every file is the same photograph.
    const { ok, out } = gate(dirWith(() => png('launcher')));
    expect(ok).toBe(false);
    expect(out).toContain('DUPLICATE captures');
  });

  it('fails when distinct images are fewer than screens', () => {
    // Duplicates spread across locales so no two files sit side by side.
    const { ok, out } = gate(dirWith((s) => png(s === 'sign-in' ? 'a' : 'b')));
    expect(ok).toBe(false);
    expect(out).toMatch(/DISTINCT IMAGES \d+ < SCREENS 4|DUPLICATE captures/);
  });

  it('still fails when a file is missing', () => {
    const dir = dirWith((s, l, c) => png(`${s}-${l}-${c}`));
    rmSync(join(dir, 'sign-in-en-light.png'));
    const { ok, out } = gate(dir);
    expect(ok).toBe(false);
    expect(out).toContain('MISSING 1 capture');
  });
});
