#!/usr/bin/env node
/**
 * Fails when a screen in the manifest has no capture for a locale and scheme.
 *
 *   node scripts/check-captures.mjs <captures-dir>
 *
 * The capture job uploads `captures/<screen>-<locale>-<scheme>.png` per matrix
 * cell. This check is the gate that makes a missing capture red instead of
 * silent: it reads the manifest, lists what is absent, and exits non-zero.
 * Screens marked `requiresAuth` are expected like any other (#155): the
 * capture script seeds a local guest session through the app's own guest
 * flow before the first of them, so a missing signed-in frame is red here
 * rather than skipped. `--skip-guest` is the one scope flag left, and it
 * drops only the tall-only guest segment frame for the small-device set.
 *
 * Presence is not the same as evidence. A run where the app never launched
 * produced sixteen files of the emulator's launcher, each with a correct name,
 * and this gate passed them (#74). So the files are also hashed: two captures
 * that are byte-identical, or a set whose distinct images number fewer than the
 * screens asked for, is a failed gate rather than a green one.
 */
import { createHash } from 'node:crypto';
import { inflateSync } from 'node:zlib';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = resolve(process.argv[2] ?? 'captures');
// `--skip-guest` drops only the `guest: true` segment frames
// (tabs-history): scripts/capture-signed-in.sh produces it on
// the tall legs alone, so the small-device gate call carries the flag and the
// tall call does not. Every other screen, signed-in included, is expected by
// both calls (#155) - there is no flag that un-gates a tab.
const skipGuest = process.argv.includes('--skip-guest');
const listScreens = process.argv.includes('--list-screens');
// Resolved from this script, not the caller's cwd: the workflow and the README
// both run from the repo root, and a gate that silently reads nothing is worse
// than no gate.
const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const manifest = JSON.parse(
  readFileSync(join(repoRoot, 'apps/mobile/captures/manifest.json'), 'utf8'),
);

// `fill` is checked rather than trusted: a malformed entry would silently
// produce an empty form photographed twice, the second image carrying the
// "filled" name while showing nothing of the kind.
for (const screen of manifest.screens) {
  if (screen.fill === undefined) continue;
  if (!Array.isArray(screen.fill) || screen.fill.length === 0) {
    throw new Error(`manifest: ${screen.id}.fill must be a non-empty array when present`);
  }
  screen.fill.forEach((step, index) => {
    if (!Number.isInteger(step.input) || step.input < 0) {
      throw new Error(`manifest: ${screen.id}.fill[${index}].input must be a non-negative integer`);
    }
    if (typeof step.text !== 'string' || step.text.length === 0) {
      throw new Error(`manifest: ${screen.id}.fill[${index}].text must be a non-empty string`);
    }
  });
}

// `scroll` asks the harness for a second frame of the same screen taken from
// the bottom of its scroll view (#179). Checked for the same reason as `fill`:
// a typo would silently photograph the top of the screen twice and the second
// image would carry the "scrolled" name while showing the same thing.
for (const screen of manifest.screens) {
  if (screen.scroll === undefined) continue;
  if (typeof screen.scroll !== 'boolean') {
    throw new Error(`manifest: ${screen.id}.scroll must be a boolean when present`);
  }
}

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


/**
 * A minimal PNG reader, so the gate can compare pixels without a dependency.
 * Device captures are 8-bit non-interlaced screenshots (colour type 6 or 2),
 * which is all this needs to handle; anything else is a loud failure rather
 * than a silently skipped check.
 */
function decodePng(buffer) {
  if (!buffer.subarray(0, 8).equals(PNG_SIGNATURE)) throw new Error('not a PNG');
  let pos = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let interlace = 0;
  const idat = [];
  while (pos + 8 <= buffer.length) {
    const length = buffer.readUInt32BE(pos);
    const type = buffer.toString('ascii', pos + 4, pos + 8);
    const data = buffer.subarray(pos + 8, pos + 8 + length);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
      interlace = data[12];
    } else if (type === 'IDAT') {
      idat.push(data);
    } else if (type === 'IEND') {
      break;
    }
    pos += 12 + length;
  }
  if (bitDepth !== 8 || interlace !== 0) {
    throw new Error(`unsupported PNG (bit depth ${bitDepth}, interlace ${interlace})`);
  }
  const channels = colorType === 6 ? 4 : colorType === 2 ? 3 : 0;
  if (!channels) throw new Error(`unsupported colour type ${colorType}`);
  const raw = inflateSync(Buffer.concat(idat));
  const stride = width * channels;
  const out = Buffer.alloc(height * stride);
  let prev = Buffer.alloc(stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const cur = Buffer.from(raw.subarray(y * (stride + 1) + 1, y * (stride + 1) + 1 + stride));
    for (let x = 0; x < stride; x++) {
      const a = x >= channels ? cur[x - channels] : 0;
      const b = prev[x];
      const c = x >= channels ? prev[x - channels] : 0;
      if (filter === 1) cur[x] = (cur[x] + a) & 0xff;
      else if (filter === 2) cur[x] = (cur[x] + b) & 0xff;
      else if (filter === 3) cur[x] = (cur[x] + ((a + b) >> 1)) & 0xff;
      else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        cur[x] = (cur[x] + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)) & 0xff;
      } else if (filter !== 0) throw new Error(`bad scanline filter ${filter}`);
    }
    cur.copy(out, y * stride);
    prev = cur;
  }
  return { width, height, channels, data: out };
}

/**
 * The band the checks skip, because the status-bar clock differs between two
 * legs of the same screen and nothing else there does. It is the status bar, not
 * a tenth of the frame: at 10% of a 2400px capture this ignored 240 rows, which
 * is the status bar plus the whole screen header. That is how a white header
 * strip passed a dark-screen check at cc20ee1 - the defect sat inside the part
 * of the frame the gate had decided not to look at.
 */
const STATUS_BAR_FRACTION = 0.03;

/**
 * Rows to skip, with a floor of one so a small fixture still has a status bar
 * to differ in: the gate's own test fixtures are 32px tall, and a fraction of a
 * row there would mean no band is skipped at all.
 */
function statusBarRows(image) {
  return Math.max(1, Math.round(image.height * STATUS_BAR_FRACTION));
}

/**
 * Mean absolute difference between two captures, ignoring the status bar. A
 * light and a dark leg of the same screen must differ by far more than this
 * threshold; identical legs measure 0.00.
 */
function meanAbsDifference(a, b, scanTo = a.height) {
  if (a.width !== b.width || a.height !== b.height) return null;
  const top = statusBarRows(a);
  let total = 0;
  let count = 0;
  for (let y = top; y < scanTo; y++) {
    for (let x = 0; x < a.width; x++) {
      const ia = (y * a.width + x) * a.channels;
      const ib = (y * b.width + x) * b.channels;
      for (let c = 0; c < 3; c++) {
        total += Math.abs(a.data[ia + c] - b.data[ib + c]);
        count++;
      }
    }
  }
  return count ? total / count : null;
}

/**
 * Mean perceived luminance of a capture, over the same area the difference is
 * measured on. This is the number that says which way round the scheme went: a
 * dark capture has to be darker than its light twin, not merely different.
 */
function meanLuminance(image, scanTo = image.height) {
  const top = statusBarRows(image);
  let total = 0;
  let count = 0;
  for (let y = top; y < scanTo; y++) {
    for (let x = 0; x < image.width; x++) {
      const at = (y * image.width + x) * image.channels;
      total += 0.2126 * image.data[at] + 0.7152 * image.data[at + 1] + 0.0722 * image.data[at + 2];
      count++;
    }
  }
  return count ? total / count : null;
}

/**
 * The difference floor and the darkness floor answer different questions, and a
 * screen can pass the first while failing the second. Verify Your Email did
 * exactly that at 456c5e5: it stayed on the static light palette, so its dark
 * capture was the same light surface with one placeholder flipped to near-white
 * - a mean absolute difference of 6.4, over this floor and visibly wrong. A dark
 * capture has to be darker than its light one by enough to mean the surface
 * changed, not just one label.
 */
const SCHEME_MAD_FLOOR = 2;
const SCHEME_LUMINANCE_DROP = 40;

/**
 * Every band of the frame, checked on its own, and the reason it exists: a
 * frame is measured as a whole, so one bright band can hide inside a dark
 * screen. At cc20ee1 the tab header was still white on a dark device - 255 in
 * both schemes, rows 72-288 - and the frame passed, because the scenes below
 * it were dark enough to carry the mean. It sat inside the top tenth of the
 * frame, which the gate used to skip entirely as "the status bar", so the
 * first version of this check measured the header zone (status bar to 20%).
 *
 * Issue 175 is that check widened to the whole frame. The bands that forced
 * it sat at rows 1430-1624 of 2400, below the header zone: the filled
 * verify-email and forgot-password captures kept a bright band in dark mode
 * (luminance 184.5 and 216.6 in dark against 193.8 and 216.6 in light, drops
 * of 9.3 and 0.0). Opening those frames (run 50294371964, head 4613e1dc)
 * showed the fields themselves dark - `card`/`muted` fills on a dark
 * background - and the bright band was the emulator keyboard, photographed
 * open in the filled state and, on verify-email, in the empty state too
 * (box one auto-focuses). ESC was tried as a dismissal and run 50315602262
 * photographed the keyboard still up in both states, so the harness instead
 * records the IME window's top row from `dumpsys window` beside each frame
 * (`<frame>.png.ime.json`) and this check scans the app surface above it,
 * naming the scanned region in its output. A frame with no sidecar, or a
 * sidecar recording no IME, is scanned over the full frame: the exclusion
 * exists only where a keyboard was measured, never by assumption, so a
 * field or any other app surface that stays light is red wherever it sits
 * above the keyboard, and a keyboard the harness failed to measure is red
 * rather than silently excluded.
 *
 * The band rule is not the frame's mean-luminance drop applied per band.
 * Measured on the run 50294371964 set, that rule fails screens that are
 * right: a primary button is the same saturated green in both schemes, and
 * the band it fills measures 189.9 light / 156.8 dark on sign-in-rnr (drop
 * 33.1) and 178.9 / 168.9 on sign-up. What a scheme-ignoring surface and a
 * keyboard have in common, and a primary button does not, is that they are
 * bright and near-neutral: white, light grey, a light field fill. So each
 * band reports the share of its pixels that are bright (luminance over 170)
 * and near-neutral (channel spread under 45), and a band fails when that
 * share is large in the dark capture and barely smaller than in its light
 * twin. On the same set the keyboard bands measure 0.93-1.00 in both
 * schemes; no other band on any screen, tall or small, en or ar, exceeds
 * 0.29 in dark with a light twin within 0.25 of it. The thresholds sit
 * between those two populations, not on either edge.
 */
const FRAME_BAND_COUNT = 24;
const BAND_BRIGHT_LUMINANCE = 170;
const BAND_NEUTRAL_SPREAD = 45;
const BAND_BRIGHT_SHARE = 0.35;
const BAND_SHARE_DROP = 0.25;

/**
 * The frame below the status bar, cut into bands so one bright strip cannot
 * be averaged away by the dark content around it. Each band is measured the
 * same way in both schemes and compared against its light twin.
 */
function frameBands(image, scanTo = image.height) {
  const from = statusBarRows(image);
  const to = scanTo;
  // Band height is the full frame's, not the scanned region's: re-cutting
  // 24 bands over the surface above a keyboard makes each band thinner,
  // and on the small set (run 50315602262, scan to row 431 of 800) a 17-row
  // band landed on the white title text of the dark forgot-password frame
  // and called the title a light band. The grid stays where the full-frame
  // check put it; the band the keyboard cuts is measured over its rows
  // above the IME top, merged into its neighbour when that slice is under
  // half a band so a sliver cannot fail on its own.
  const bandHeight = Math.ceil((image.height - from) / FRAME_BAND_COUNT);
  const ranges = [];
  for (let start = from; start < to; start += bandHeight) {
    ranges.push([start, Math.min(start + bandHeight, to)]);
  }
  if (ranges.length > 1 && ranges[ranges.length - 1][1] - ranges[ranges.length - 1][0] < bandHeight / 2) {
    ranges[ranges.length - 2][1] = ranges[ranges.length - 1][1];
    ranges.pop();
  }
  const bands = [];
  for (const [start, end] of ranges) {
    if (end <= start) continue;
    let total = 0;
    let brightNeutral = 0;
    let count = 0;
    for (let y = start; y < end; y++) {
      for (let x = 0; x < image.width; x++) {
        const at = (y * image.width + x) * image.channels;
        const [r, g, b] = [image.data[at], image.data[at + 1], image.data[at + 2]];
        const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        total += luminance;
        if (luminance > BAND_BRIGHT_LUMINANCE
          && Math.max(r, g, b) - Math.min(r, g, b) < BAND_NEUTRAL_SPREAD) brightNeutral++;
        count++;
      }
    }
    if (count) {
      bands.push({
        from: start,
        to: end,
        luminance: total / count,
        brightNeutralShare: brightNeutral / count,
      });
    }
  }
  return bands;
}

/**
 * Content contrast, which neither the mean nor the light/dark comparison can
 * see. At f717e12 the workout screen's text was black on a dark surface in dark
 * mode - luminance 0 on 19, a ratio of essentially one to one - and every check
 * above passed it: the frame was dark, the pair differed, and a person could not
 * read the screen.
 *
 * The content region is everything below the status bar and above the tab
 * bar. The spread between its darkest and brightest parts is what "there is
 * something readable here" means; a screen that paints its text in the
 * surface colour has no spread at all. Measured on both legs, because
 * unreadable is unreadable in either scheme.
 *
 * The window starts at the status bar, not at a fifth of the frame. It used
 * to start at 20% (row 480 of 2400), and a short empty-state screen keeps
 * all of its words above that line: tabs-history at PR #227 head cacf4275
 * ends its text at about row 440, so the check scanned 1632 rows of empty
 * surface and reported a spread of zero on a screen that renders (run
 * 50391067768). A window that cannot see a short screen fails every short
 * screen and passes every tall one, which is the opposite of what this
 * check is for. A genuinely blank frame still has no spread in the wider
 * window and still fails with the same sentence.
 */
const CONTENT_BOTTOM = 0.88;
const CONTENT_CONTRAST_FLOOR = 40;

/** The 1st and 99th percentile luminance of the content region. */
function contentContrast(image, scanTo = image.height) {
  const from = statusBarRows(image);
  const to = Math.min(Math.floor(image.height * CONTENT_BOTTOM), scanTo);
  const values = [];
  for (let y = from; y < to; y++) {
    for (let x = 0; x < image.width; x++) {
      const at = (y * image.width + x) * image.channels;
      values.push(0.2126 * image.data[at] + 0.7152 * image.data[at + 1] + 0.0722 * image.data[at + 2]);
    }
  }
  if (!values.length) return null;
  values.sort((a, b) => a - b);
  // The extremes, not the quartiles: a screen's text is a fraction of a
  // percent of its pixels, and a 1st/99th percentile pair reports "uniform" for
  // a screen that plainly has words on it.
  const low = values[Math.floor(values.length * 0.001)];
  const high = values[Math.floor(values.length * 0.999)];
  return { low, high, spread: high - low };
}

/**
 * The IME top row recorded beside a frame by the capture harness, or null
 * when no keyboard was measured for it. A malformed sidecar is an error the
 * caller reports, not a silent full-frame scan: a sidecar that cannot be
 * read means the harness and the gate disagree about what was photographed.
 * An IME top in the top third of the frame is likewise refused - a keyboard
 * does not cover two thirds of a phone (measured tops: row 1499 of 2400
 * tall, 431 of 800 small, run 50315602262), and accepting one would let a
 * bad measurement hide most of the app surface from every check above.
 */
function imeTopFor(file, image) {
  const sidecar = join(dir, `${file}.ime.json`);
  if (!existsSync(sidecar)) return { imeTop: null, recorded: false };
  let parsed;
  try {
    parsed = JSON.parse(readFileSync(sidecar, 'utf8'));
  } catch (error) {
    return { error: `${file}.ime.json is not readable JSON (${error.message})` };
  }
  if (parsed.imeTop === null || parsed.imeTop === undefined) return { imeTop: null, recorded: true };
  if (!Number.isInteger(parsed.imeTop)
    || parsed.imeTop <= image.height / 3
    || parsed.imeTop >= image.height) {
    return {
      error: `${file}.ime.json records imeTop ${JSON.stringify(parsed.imeTop)} for a ${image.height}-row frame, which is not a keyboard top`,
    };
  }
  return { imeTop: parsed.imeTop, recorded: true };
}

if (listScreens) {
  for (const screen of manifest.screens) {
    // The guest segment frames are not deep-link captures: the History frame
    // needs a segment tap, so scripts/capture-signed-in.sh owns them and the
    // ordinary loop must not photograph the Workout segment under its name.
    if (screen.guest) continue;
    // Third field: the fill steps, `input::text` pairs joined by `;;`. Empty for
    // a screen with no fill, so the capture script reads one shape either way.
    const fillSpec = (screen.fill ?? []).map((step) => `${step.input}::${step.text}`).join(';;');
    console.log(
      `${screen.id}|${screen.deepLink}|${fillSpec}|${screen.requiresAuth ? 'auth' : ''}|${screen.scroll ? 'scroll' : ''}`,
    );
  }
  process.exit(0);
}

const wanted = [];
for (const screen of manifest.screens) {
  if (skipGuest && screen.guest) continue;
  for (const locale of manifest.locales) {
    for (const scheme of manifest.schemes) {
      wanted.push({ file: `${screen.id}-${locale}-${scheme}.png`, screen: screen.id, locale, scheme });
      // The filled state is a capture the job must produce too, and it is named
      // as its own screen so the light/dark comparison below runs on it as well:
      // a filled form that ignores the device scheme is the same defect as an
      // empty one that does. It also makes a fill that never landed fail the
      // hash check, because that pair would be byte-identical.
      if (screen.fill !== undefined) {
        wanted.push({
          file: `${screen.id}-filled-${locale}-${scheme}.png`,
          screen: `${screen.id}-filled`,
          locale,
          scheme,
        });
      }
    }
  }
}

const missing = wanted
  .map((w) => ({ ...w, problem: captureProblem(join(dir, w.file)) }))
  .filter((w) => w.problem !== null);
const skipped = manifest.screens
  .filter((s) => skipGuest && s.guest)
  .map((s) => s.id);

console.log(`captures dir: ${dir}`);
console.log(`expected: ${wanted.length} (${manifest.locales.join('/')} x ${manifest.schemes.join('/')})`);
console.log(`present: ${wanted.length - missing.length}`);
if (skipped.length) console.log(`skipped (guest segment frames, tall only): ${skipped.join(', ')}`);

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

/**
 * Scheme check, which the hash check cannot make. A screen that ignores the
 * device scheme renders light in both legs; the files still differ, because the
 * status-bar clock differs, so hashes pass it. Comparing the pixels below the
 * status bar is the only thing that catches it.
 */
const schemeFailed = [];
for (const screen of new Set(wanted.map((w) => w.screen))) {
  for (const locale of manifest.locales) {
    const lightFile = `${screen}-${locale}-light.png`;
    const darkFile = `${screen}-${locale}-dark.png`;
    if (!manifest.schemes.includes('light') || !manifest.schemes.includes('dark')) continue;
    let mad;
    let light;
    let dark;
    let scanTo;
    try {
      light = decodePng(readFileSync(join(dir, lightFile)));
      dark = decodePng(readFileSync(join(dir, darkFile)));
      const lightIme = imeTopFor(lightFile, light);
      const darkIme = imeTopFor(darkFile, dark);
      if (lightIme.error || darkIme.error) {
        schemeFailed.push(`${screen} ${locale}: ${lightIme.error ?? darkIme.error}`);
        continue;
      }
      // One scanned region for the pair, the smaller of the two app
      // surfaces, so light and dark are measured over the same rows. The
      // region is printed for every pair: a red band means nothing until
      // the reader knows whether the rows it sat in were the app's.
      scanTo = Math.min(light.height, lightIme.imeTop ?? light.height, darkIme.imeTop ?? dark.height);
      // Three states, named as three: a measured keyboard excluded, a
      // sidecar that recorded no keyboard (full frame is the app), and a
      // sidecar that never arrived (full frame, and the reader is told
      // the measurement is missing rather than that there was none).
      const missing = [lightIme, darkIme].filter((ime) => !ime.recorded).length;
      console.log(
        `scheme scan ${screen} ${locale}: rows ${statusBarRows(dark)}-${scanTo} of ${dark.height}`
        + (scanTo < dark.height
          ? ` (IME below row ${scanTo} excluded, measured at capture time)`
          : missing
            ? ` (full frame, no IME sidecar arrived for ${missing} of the pair)`
            : ' (full frame, sidecars recorded no IME)'),
      );
      mad = meanAbsDifference(light, dark, scanTo);
    } catch (error) {
      schemeFailed.push(`${screen} ${locale}: could not compare (${error.message})`);
      continue;
    }
    if (mad === null) {
      schemeFailed.push(`${screen} ${locale}: light and dark differ in size, so they are not the same screen`);
      continue;
    }
    if (mad < SCHEME_MAD_FLOOR) {
      schemeFailed.push(
        `${screen} ${locale}: light and dark are the same pixels (mean abs difference ${mad.toFixed(2)} < ${SCHEME_MAD_FLOOR}) - the screen ignores the device scheme`,
      );
      continue;
    }
    const lightLuminance = meanLuminance(light, scanTo);
    const darkLuminance = meanLuminance(dark, scanTo);
    if (lightLuminance !== null && darkLuminance !== null
      && lightLuminance - darkLuminance < SCHEME_LUMINANCE_DROP) {
      schemeFailed.push(
        `${screen} ${locale}: the dark capture is not darker (luminance ${darkLuminance.toFixed(1)} against ${lightLuminance.toFixed(1)} in light, a drop of ${(lightLuminance - darkLuminance).toFixed(1)} < ${SCHEME_LUMINANCE_DROP}) - the surface ignores the device scheme even though the text moved`,
      );
    }
    // And every band of the frame, because the mean can hide one bright band
    // anywhere in it: at cc20ee1 the white header sat in the top 216 rows and
    // the dark content under it carried the average, and at 4613e1dc the
    // keyboard sat below row 1430 doing the same (issue 175).
    const lightBands = frameBands(light, scanTo);
    const darkBands = frameBands(dark, scanTo);
    for (let index = 0; index < Math.min(lightBands.length, darkBands.length); index++) {
      const lightBand = lightBands[index];
      const darkBand = darkBands[index];
      if (darkBand.brightNeutralShare >= BAND_BRIGHT_SHARE
        && lightBand.brightNeutralShare - darkBand.brightNeutralShare < BAND_SHARE_DROP) {
        schemeFailed.push(
          `${screen} ${locale}: a band stayed light in the dark capture (rows ${darkBand.from}-${darkBand.to} of ${dark.height}, scanned rows ${statusBarRows(dark)}-${scanTo}: luminance ${darkBand.luminance.toFixed(1)} against ${lightBand.luminance.toFixed(1)} in light, bright neutral share ${darkBand.brightNeutralShare.toFixed(2)} against ${lightBand.brightNeutralShare.toFixed(2)}) - part of the screen ignores the device scheme while the rest follows it`,
        );
        break;
      }
    }
    // And the content itself, in both legs: text painted in the surface colour
    // is unreadable whatever the scheme, and no check above sees it.
    for (const [schemeName, image] of [['light', light], ['dark', dark]]) {
      const contrast = contentContrast(image, scanTo);
      if (contrast && contrast.spread < CONTENT_CONTRAST_FLOOR) {
        schemeFailed.push(
          `${screen} ${locale} (${schemeName}): nothing in the content region contrasts with the surface (luminance ${contrast.low.toFixed(1)} to ${contrast.high.toFixed(1)}, a spread of ${contrast.spread.toFixed(1)} < ${CONTENT_CONTRAST_FLOOR}) - the text is painted in the surface colour`,
        );
      }
    }
  }
}
if (schemeFailed.length) {
  console.error(`\nSCHEME NOT APPLIED: ${schemeFailed.length} screen/locale pair(s)`);
  for (const line of schemeFailed) console.error(`  ${line}`);
  process.exit(1);
}
console.log('scheme: every light/dark pair differs below the status bar, and every dark capture is darker');

console.log('\nall expected captures present, one distinct image per screen');
