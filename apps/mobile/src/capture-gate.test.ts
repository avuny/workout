import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';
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

/**
 * A real PNG, because the gate now decodes pixels to compare the light and dark
 * legs. A fake file with a PNG signature would fail that check as undecodable,
 * which is the correct behaviour and a useless fixture.
 */
function crc32(buffer: Buffer): number {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

/**
 * A 32x32 PNG in one base colour with a little deterministic noise, so it is
 * over the gate's 1KB floor, differs between two colours by a wide margin, and
 * still hashes uniquely per file.
 */
function png(
  [r, g, b]: [number, number, number],
  top?: [number, number, number],
  band?: { from: number; to: number; color: [number, number, number] },
  // A real capture has words on it, so the fixture does too: a strip of the
  // opposite colour inside the content region. Without it every fixture is a
  // flat rectangle, which the content-contrast check correctly calls
  // unreadable. `flat` turns the strip off for the test that needs that.
  flat = false,
  // Where the words sit. The default is mid-frame; the short-screen test
  // moves them up under the status bar, where a short empty state puts them.
  textRows: { from: number; to: number } = { from: 12, to: 16 },
): Buffer {
  const width = 32;
  const height = 32;
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type: truecolour
  const rows = Buffer.alloc(height * (1 + width * 3));
  let seed = 12345;
  const next = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return (seed >> 8) % 7;
  };
  for (let y = 0; y < height; y++) {
    const rowStart = y * (1 + width * 3);
    rows[rowStart] = 0; // filter: none
    for (let x = 0; x < width; x++) {
      const at = rowStart + 1 + x * 3;
      // `top` paints the band the gate ignores (the status bar), so a fixture
      // can differ in bytes while being identical where the gate looks.
      // `band` paints a block inside the area the gate looks at, so a fixture
      // can move some pixels without changing the surface underneath.
      // Partial width, as words are: a full-width strip of the opposite colour
      // is a bright neutral band in the dark leg, which the full-frame band
      // check (issue 175) rightly calls a surface that stayed light.
      const text = !flat && y >= textRows.from && y < textRows.to && x >= 4 && x < 12 ? [255 - r, 255 - g, 255 - b] : null;
      const [cr, cg, cb] = top && y < 3
        ? top
        : band && y >= band.from && y < band.to
          ? band.color
          : (text as [number, number, number]) ?? [r, g, b];
      rows[at] = Math.max(0, Math.min(255, cr + next() - 3));
      rows[at + 1] = Math.max(0, Math.min(255, cg + next() - 3));
      rows[at + 2] = Math.max(0, Math.min(255, cb + next() - 3));
    }
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(rows)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const LIGHT: [number, number, number] = [250, 250, 248];
const DARK: [number, number, number] = [18, 20, 22];

/** Distinct per capture, and light and dark differ as they must. */
function shade(name: string, locale: string, scheme: string): [number, number, number] {
  // The offset is added in dark and subtracted in light, so every fixture stays
  // inside the channel range: a shade that clamps to 0,0,0 compresses to a
  // uniform image under a kilobyte and the gate fails the fixture for being too
  // small instead of testing the rule it was built for.
  const offset = (CAPTURE_NAMES.indexOf(name) * 2 + LOCALES.indexOf(locale)) % 40;
  const base = scheme === 'dark' ? DARK : LIGHT;
  const sign = scheme === 'dark' ? 1 : -1;
  return [base[0] + sign * offset, base[1] + sign * offset, base[2] + sign * offset];
}

// Read from the manifest, not typed here: a screen added to the manifest is a
// screen this gate must expect, and a hardcoded list silently stopped testing
// the new ones the moment onboarding joined (#109).
const MANIFEST = JSON.parse(readFileSync(join(REPO, 'apps/mobile/captures/manifest.json'), 'utf8'));
// Signed-in screens are expected too (#155): the capture script seeds a
// local guest session, so filtering them out here would let a missing tab
// frame pass the very gate that exists to catch it.
const SCREENS: string[] = MANIFEST.screens.map((s: { id: string }) => s.id);
// A screen whose entry carries `fill` owes a second capture per locale and
// scheme: the same screen in its live state. The gate holds it to the same
// content rules, and the fixture has to produce it or every case here would
// pass against an incomplete set for the wrong reason.
const FILLED: string[] = MANIFEST.screens
  .filter((s: { fill?: unknown }) => s.fill !== undefined)
  .map((s: { id: string }) => s.id);
const CAPTURE_NAMES = SCREENS.flatMap((id) => (FILLED.includes(id) ? [id, `${id}-filled`] : [id]));
const LOCALES = ['en', 'ar'];
const SCHEMES = ['light', 'dark'];

function dirWith(builder: (screen: string, locale: string, scheme: string) => Buffer): string {
  const dir = mkdtempSync(join(tmpdir(), 'gate-'));
  for (const screen of CAPTURE_NAMES) {
    for (const locale of LOCALES) {
      for (const scheme of SCHEMES) {
        writeFileSync(join(dir, `${screen}-${locale}-${scheme}.png`), builder(screen, locale, scheme));
      }
    }
  }
  return dir;
}

/** The IME sidecar the harness writes beside a frame (issue 175). */
function writeIme(dir: string, imeTop: number | null): void {
  for (const screen of CAPTURE_NAMES) {
    for (const locale of LOCALES) {
      for (const scheme of SCHEMES) {
        writeFileSync(
          join(dir, `${screen}-${locale}-${scheme}.png.ime.json`),
          JSON.stringify({ imeTop }),
        );
      }
    }
  }
}

function gate(dir: string, ...args: string[]): { ok: boolean; out: string } {
  try {
    const out = execFileSync('node', ['scripts/check-captures.mjs', dir, ...args], {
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
  it('passes a distinct image per capture', () => {
    const { ok, out } = gate(dirWith((s, l, c) => png(shade(s, l, c))));
    // The denominator is the number of distinct captures the gate now expects,
    // which is the screens plus the filled states the manifest asks for.
    expect(out).toContain(`distinct images: ${CAPTURE_NAMES.length * 4} of ${CAPTURE_NAMES.length} screens`);
    expect(out).toContain('scheme: every light/dark pair differs');
    expect(ok).toBe(true);
  });

  it('fails when one image is reused across files', () => {
    // The launcher case: every file is the same photograph.
    const { ok, out } = gate(dirWith(() => png(DARK)));
    expect(ok).toBe(false);
    expect(out).toContain('DUPLICATE captures');
  });

  it('fails when distinct images are fewer than screens', () => {
    // Duplicates spread across locales so no two files sit side by side.
    const { ok, out } = gate(dirWith((s) => png(s === 'sign-in' ? DARK : LIGHT)));
    expect(ok).toBe(false);
    expect(out).toMatch(new RegExp(`DISTINCT IMAGES \\d+ < SCREENS ${SCREENS.length}|DUPLICATE captures`));
  });

  it('fails when a screen renders the same pixels in both schemes', () => {
    // The #112 case: the app resolved light for both legs, so the files differ
    // only by the status-bar clock. Hashes pass that; the pixel check must not.
    const { ok, out } = gate(
      dirWith((s, l, c) =>
        // Same pixels below the status bar, different clock in it: the bytes
        // differ, so the hash check passes and only the pixel check catches it.
        // The clock differs in the status bar (the one row the gate skips) and
        // nothing below it does.
        c === 'dark'
          ? png(shade(s, l, 'light'), undefined, { from: 0, to: 1, color: [200, 10, 10] })
          : png(shade(s, l, c)),
      ),
    );
    expect(ok).toBe(false);
    expect(out).toContain('SCHEME NOT APPLIED');
    expect(out).toContain('light and dark are the same pixels');
  });

  it('fails when the header stays light in the dark capture', () => {
    // The cc20ee1 case: the tab header was still white on a dark device, 255 in
    // both schemes, while the scenes below it went dark. The frame's mean drops
    // far enough to pass the surface check, and the band sat inside the top
    // tenth the gate used to skip as "the status bar", so only a header-zone
    // check catches it.
    const { ok, out } = gate(
      dirWith((s, l, c) => (c === 'dark' ? png(shade(s, l, c), LIGHT) : png(shade(s, l, c)))),
    );
    expect(ok).toBe(false);
    expect(out).toContain('a band stayed light in the dark capture');
  });

  it('fails when a band below the header stays light in the dark capture', () => {
    // The issue 175 case: the bright band sat at rows 1430-1624 of 2400, far
    // below the header zone the band check used to cover, so the widened
    // full-frame check is the only thing that catches it. The fixture paints
    // the same white block low in the frame in both schemes - a surface, or
    // a keyboard, that ignores the scheme - while the rest of the dark leg
    // is properly dark and the frame mean drops as it should.
    const { ok, out } = gate(
      dirWith((s, l, c) =>
        png(shade(s, l, c), undefined, { from: 20, to: 24, color: [240, 240, 240] }),
      ),
    );
    expect(ok).toBe(false);
    expect(out).toContain('a band stayed light in the dark capture');
  });

  it('excludes a measured keyboard below the recorded IME top, and names the scanned region', () => {
    // Run 50315602262: the keyboard sat at rows 1499-2303 of 2400 in both
    // schemes while the app surface above it followed the scheme, and the
    // full-frame band check called the keyboard a light band. With the IME
    // top recorded at capture time the same bright block below it is the
    // keyboard, not the app, and the gate says which rows it scanned.
    const dir = dirWith((s, l, c) =>
      png(shade(s, l, c), undefined, { from: 20, to: 24, color: [240, 240, 240] }),
    );
    writeIme(dir, 20);
    const { ok, out } = gate(dir);
    expect(out).toContain('rows 1-20 of 32 (IME below row 20 excluded');
    expect(ok).toBe(true);
  });

  it('still fails when the bright band sits above the recorded IME top', () => {
    // The exclusion is the measured keyboard rows and nothing above them:
    // a surface that stays light inside the app region is red wherever the
    // keyboard starts below it. This is the deliberately broken surface
    // the widened gate has to be seen failing on.
    const dir = dirWith((s, l, c) =>
      png(shade(s, l, c), undefined, { from: 20, to: 24, color: [240, 240, 240] }),
    );
    writeIme(dir, 28);
    const { ok, out } = gate(dir);
    expect(ok).toBe(false);
    expect(out).toContain('a band stayed light in the dark capture');
    expect(out).toContain('scanned rows 1-28');
  });

  it('names a missing sidecar as missing, and a recorded null as recorded', () => {
    // Run 50327952003: every sidecar arrived recording null and the gate
    // said "no IME recorded", which read as a normal state. The three
    // states are different facts and the log says which one it is.
    const noSidecars = gate(dirWith((s, l, c) => png(shade(s, l, c))));
    expect(noSidecars.out).toContain('full frame, no IME sidecar arrived for 2 of the pair');
    const dir = dirWith((s, l, c) => png(shade(s, l, c)));
    writeIme(dir, null);
    const recordedNull = gate(dir);
    expect(recordedNull.out).toContain('full frame, sidecars recorded no IME');
    expect(recordedNull.ok).toBe(true);
  });

  it('fails on a malformed IME sidecar instead of guessing the region', () => {
    const dir = dirWith((s, l, c) => png(shade(s, l, c)));
    writeFileSync(join(dir, 'sign-in-en-dark.png.ime.json'), '{"imeTop":4}');
    const { ok, out } = gate(dir);
    expect(ok).toBe(false);
    expect(out).toContain('sign-in-en-dark.png.ime.json records imeTop 4');
  });

  it('fails when the text is painted in the surface colour', () => {
    // The f717e12 case: the workout screen's text was black on a dark surface
    // in dark mode, 0 on 19, and every other check passed it because the frame
    // was dark and the pair differed. A flat capture is exactly that screen.
    const { ok, out } = gate(dirWith((s, l, c) => png(shade(s, l, c), undefined, undefined, true)));
    expect(ok).toBe(false);
    expect(out).toContain('nothing in the content region contrasts with the surface');
  });

  it('passes a short screen whose words end above a fifth of the frame', () => {
    // The tabs-history case at PR #227 head cacf4275 (run 50391067768): the
    // segmented control, title and empty-state sentence all end at about
    // row 440 of 2400, and the content-contrast window started at 20% of
    // the frame (row 480), so it scanned empty surface and reported a
    // spread of zero on a screen that renders. The window starts at the
    // status bar now. In this 32-row fixture that is row 1, the old
    // window started at row 6, and the words sit at rows 2-5: below the
    // status bar, above the old line, nothing readable under them.
    const { ok, out } = gate(
      dirWith((s, l, c) => png(shade(s, l, c), undefined, undefined, false, { from: 2, to: 6 })),
    );
    expect(out).not.toContain('nothing in the content region contrasts');
    expect(ok).toBe(true);
  });

  it('still fails when a file is missing', () => {
    const dir = dirWith((s, l, c) => png(shade(s, l, c)));
    rmSync(join(dir, 'sign-in-en-light.png'));
    const { ok, out } = gate(dir);
    expect(ok).toBe(false);
    expect(out).toContain('MISSING 1 capture');
  });

  it('fails when a signed-in capture is missing', () => {
    // The #155 hole: workout/exercises/profile were filtered out of the
    // expected set, so their absence was green. A missing tab frame is red.
    const dir = dirWith((s, l, c) => png(shade(s, l, c)));
    rmSync(join(dir, 'workout-en-light.png'));
    const { ok, out } = gate(dir);
    expect(ok).toBe(false);
    expect(out).toContain('MISSING 1 capture');
    expect(out).toContain('workout-en-light.png');
  });

  it('skips only the guest segment frames under --skip-guest', () => {
    // The small-device set has no tabs-history frame: the segment tap that
    // produces it runs on the tall legs alone (#153). There is no
    // tabs-workout frame to skip: the workout screen is that image (#155).
    // Without the flag their absence is red; with it, the same directory
    // passes and a missing signed-in tab is still red.
    const dir = dirWith((s, l, c) => png(shade(s, l, c)));
    for (const screen of ['tabs-history']) {
      for (const locale of LOCALES) {
        for (const scheme of SCHEMES) rmSync(join(dir, `${screen}-${locale}-${scheme}.png`));
      }
    }
    expect(gate(dir).ok).toBe(false);
    expect(gate(dir, '--skip-guest').ok).toBe(true);
    rmSync(join(dir, 'profile-en-light.png'));
    const skipped = gate(dir, '--skip-guest');
    expect(skipped.ok).toBe(false);
    expect(skipped.out).toContain('profile-en-light.png');
  });

  it('fails when a filled capture is missing', () => {
    const dir = dirWith((s, l, c) => png(shade(s, l, c)));
    rmSync(join(dir, `${FILLED[0]}-filled-en-light.png`));
    const { ok, out } = gate(dir);
    expect(ok).toBe(false);
    expect(out).toContain('MISSING 1 capture');
    expect(out).toContain(`${FILLED[0]}-filled-en-light.png`);
  });

  it('fails when the filled capture is the empty screen under a filled name', () => {
    // The fill that never landed, which is what the harness must not save: the
    // same form twice, the second one carrying a name that claims it was typed
    // into. Byte-identical files are the duplicate rule's business.
    const dir = dirWith((s, l, c) =>
      s.endsWith('-filled')
        ? png(shade(s.slice(0, -'-filled'.length), l, c))
        : png(shade(s, l, c)),
    );
    const { ok, out } = gate(dir);
    expect(ok).toBe(false);
    expect(out).toContain('DUPLICATE captures');
  });

  it('fails when the dark capture keeps the light surface and only a label moves', () => {
    // The Verify Your Email case at 456c5e5: the screen stayed on the static
    // light palette, so the dark leg was the same light surface with one
    // placeholder flipped to near-white. That is a real difference (6.4 by the
    // difference floor, so it passed) and it is not a dark screen, which is what
    // the darkness floor exists to catch.
    const { ok, out } = gate(
      dirWith((s, l, c) =>
        c === 'dark'
          ? png(shade(s, l, 'light'), undefined, { from: 3, to: 12, color: [255, 255, 255] })
          : png(shade(s, l, c)),
      ),
    );
    expect(ok).toBe(false);
    expect(out).toContain('SCHEME NOT APPLIED');
    expect(out).toContain('the dark capture is not darker');
  });
});
