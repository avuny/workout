import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { stripComments } from './scan-source';
import { darkPalette, darkTheme, lightPalette, lightTheme } from './tokens';

/**
 * Light and dark are one theme with two palettes, not a light app with a dark
 * mode bolted on. These checks fail the build when the two drift apart, which
 * is the failure that only shows up on a device in the other scheme:
 *
 * 1. A colour added to one palette and not the other.
 * 2. A raw colour literal anywhere but the token module.
 * 3. A second place that reads the device scheme instead of the provider.
 * 4. Once uniwind lands, a CSS variable in `global.css` with no token behind
 *    it (or the reverse), so the class layer and the JS layer cannot diverge.
 */

// Files that predate the raw-colour rule. This list only shrinks: fix a file,
// delete its line, and lower the count in the same commit.
const RAW_COLOUR_ALLOWLIST = [
  'src/features/app-shell/tabs.ts',
  'src/features/onboarding/slide-carousel.tsx',
];
const RAW_COLOUR_ALLOWLIST_SIZE = 2;

// The admin console is held to the same rule: one theme file, no raw colours
// in components. It has no theme file yet, so its six current screens are
// allowlisted here, pinned, and the list only shrinks.
const ADMIN_RAW_COLOUR_ALLOWLIST = [
  'platform-admin/src/features/audit/audit-screen.tsx',
  'platform-admin/src/features/auth/sign-in-screen.tsx',
  'platform-admin/src/features/catalog/catalog-screen.tsx',
  'platform-admin/src/features/overrides/overrides-screen.tsx',
  'platform-admin/src/features/plans/plans-screen.tsx',
  'platform-admin/src/features/slides/slides-screen.tsx',
];
const ADMIN_RAW_COLOUR_ALLOWLIST_SIZE = 6;

const COLOUR = /#[0-9a-fA-F]{3,8}\b|\brgba?\(/;

// Tailwind palette classes are hardcoded colours too. Semantic roles only:
// `text-foreground`, `bg-primary`, `text-primary-foreground`, never
// `text-white` or `bg-red-500`, because the literal does not change in dark.
const PALETTE_CLASS =
  /\b(?:text|bg|border|ring|fill|stroke|from|to|via|shadow|outline|divide|placeholder|accent|caret|decoration)-(?:white|black|(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3})\b/;
const packageRoot = join(process.cwd());
const srcRoot = join(packageRoot, 'src');

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return sourceFiles(full);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.(ts|tsx)$/.test(name) ? [full] : [];
  });
}

describe('theme parity', () => {
  it('light and dark expose the same colour names', () => {
    expect(Object.keys(darkPalette).sort()).toEqual(Object.keys(lightPalette).sort());
    expect(Object.keys(darkTheme.color).sort()).toEqual(Object.keys(lightTheme.color).sort());
  });

  it('every palette entry is a colour value, not an empty or borrowed token', () => {
    for (const [scheme, palette] of [
      ['light', lightPalette],
      ['dark', darkPalette],
    ] as const) {
      for (const [name, value] of Object.entries(palette)) {
        expect(value, `${scheme}.${name}`).toMatch(COLOUR);
      }
    }
  });

  it('no raw colour literals outside the token module', () => {
    // Routes are scanned too: a colour in app/ is as much a raw colour as one
    // in src/, and the guide says "anywhere else".
    const offenders = [...sourceFiles(srcRoot), ...sourceFiles(join(packageRoot, 'app'))]
      .map((file) => file.slice(packageRoot.length + 1))
      .filter((file) => file !== 'src/ui/tokens.ts')
      .filter((file) => !RAW_COLOUR_ALLOWLIST.includes(file))
      // Comments are not code. A comment that cites an issue as a hash number
      // is not a colour literal, and a gate that says it is teaches people to
      // reword comments instead of trusting the gate (#126, twice in one day).
      .filter((file) => COLOUR.test(stripComments(readFileSync(join(packageRoot, file), 'utf8'))));
    expect(offenders, 'move the colour into src/ui/tokens.ts').toEqual([]);
  });

  it('no palette colour classes in components, only semantic roles', () => {
    const offenders = [...sourceFiles(srcRoot), ...sourceFiles(join(packageRoot, 'app'))]
      .map((file) => file.slice(packageRoot.length + 1))
      .filter((file) => PALETTE_CLASS.test(stripComments(readFileSync(join(packageRoot, file), 'utf8'))));
    expect(offenders, 'use a semantic role: text-foreground, bg-primary, text-primary-foreground').toEqual([]);
  });

  it('the admin console has no raw colour literals outside its allowlist', () => {
    const appsRoot = join(packageRoot, '..');
    const offenders = sourceFiles(join(appsRoot, 'platform-admin', 'src'))
      .map((file) => file.slice(appsRoot.length + 1))
      .filter((file) => !ADMIN_RAW_COLOUR_ALLOWLIST.includes(file))
      .filter((file) => COLOUR.test(stripComments(readFileSync(join(appsRoot, file), 'utf8'))));
    expect(offenders, 'move the colour into the admin theme file').toEqual([]);
    expect(ADMIN_RAW_COLOUR_ALLOWLIST).toHaveLength(ADMIN_RAW_COLOUR_ALLOWLIST_SIZE);
    for (const file of ADMIN_RAW_COLOUR_ALLOWLIST) {
      expect(existsSync(join(appsRoot, file)), file).toBe(true);
    }
  });

  it('the allowlist only shrinks and names files that exist', () => {
    expect(RAW_COLOUR_ALLOWLIST).toHaveLength(RAW_COLOUR_ALLOWLIST_SIZE);
    for (const file of RAW_COLOUR_ALLOWLIST) {
      expect(existsSync(join(packageRoot, file)), file).toBe(true);
    }
  });

  it('the device scheme is read in one place: the theme provider', () => {
    const readers = [...sourceFiles(srcRoot), ...sourceFiles(join(packageRoot, 'app'))]
      .map((file) => file.slice(packageRoot.length + 1))
      .filter((file) => readFileSync(join(packageRoot, file), 'utf8').includes('useColorScheme'))
      .filter((file) => file !== 'src/ui/theme.tsx');
    expect(readers, 'read the scheme through useTheme(), not the device').toEqual([]);
  });

  it('global.css declares the same colour names and values as the token module, in both themes', () => {
    // The uniwind unit (#65) landed global.css, so this check is no longer
    // skipped: the class layer and the JS token layer must agree on every
    // role, name and value, in the light and the dark @variant alike.
    const css = readFileSync(join(packageRoot, 'global.css'), 'utf8');
    const kebab = (name: string) => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
    const normalise = (value: string) => value.toLowerCase().replace(/\s+/g, '');
    for (const [variant, palette] of [
      ['light', lightPalette],
      ['dark', darkPalette],
    ] as const) {
      const block = css.match(new RegExp(`@variant ${variant} \\{([^}]*)\\}`))?.[1];
      expect(block, `@variant ${variant} block in global.css`).toBeDefined();
      const declared = Object.fromEntries(
        [...(block ?? '').matchAll(/--color-([a-z0-9-]+)\s*:\s*([^;]+);/g)].map((m) => [
          m[1],
          normalise(m[2]),
        ]),
      );
      const expected = Object.fromEntries(
        Object.entries(palette).map(([name, value]) => [kebab(name), normalise(value)]),
      );
      expect(declared, `@variant ${variant} vs ${variant}Palette`).toEqual(expected);
    }
  });
});

/**
 * The spec's token file and this module must name the same roles with the same
 * values. They are two copies of one palette on purpose (the spec is the
 * record, this is the code), and a copy that drifts is how a screen ends up
 * painting a colour the spec says fails contrast.
 */
const SPEC_TOKENS = readFileSync(
  join(__dirname, '../../../../docs/modules/design-system/tokens.ts'),
  'utf8',
);

function specPalette(name: 'lightPalette' | 'darkPalette'): Record<string, string> {
  // The light block ends where the dark one starts: it closes with `} as const;`,
  // so slicing to the first `};` would swallow both palettes and return dark.
  const start = SPEC_TOKENS.indexOf(`export const ${name}`);
  const end =
    name === 'lightPalette'
      ? SPEC_TOKENS.indexOf('export const darkPalette')
      : SPEC_TOKENS.indexOf('};', start);
  const block = SPEC_TOKENS.slice(start, end);
  const out: Record<string, string> = {};
  for (const m of block.matchAll(/^ {2}([a-zA-Z]+): '([^']+)'/gm)) out[m[1]] = m[2];
  return out;
}

/**
 * The brand tile is primaryTint carrying the brand mark, whose raster is
 * #141613 in both schemes. In dark that pair read 1.32:1 (the tile
 * swallowed the mark) and in light the tile read 1.10:1 against the page
 * (the square disappeared) — #145. Both pairs are pinned here so a
 * palette edit cannot quietly bring either back, along with the two
 * roles that sit on the tint and moved with it.
 */
function contrast(a: string, b: string): number {
  const luminance = (hex: string) => {
    const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    const [r, g, blue] = channels.map((c) =>
      c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
    );
    return 0.2126 * r + 0.7152 * g + 0.0722 * blue;
  };
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe('brand tile contrast (#145)', () => {
  it.each([
    ['light', lightPalette],
    ['dark', darkPalette],
  ] as const)('%s: mark clears the tile and the tile keeps an edge', (_scheme, palette) => {
    expect(contrast('#141613', palette.primaryTint)).toBeGreaterThanOrEqual(2);
    expect(contrast(palette.primaryTint, palette.background)).toBeGreaterThanOrEqual(1.25);
    expect(contrast(palette.primaryTintForeground, palette.primaryTint)).toBeGreaterThanOrEqual(
      4.5,
    );
    expect(contrast(palette.primaryBorder, palette.primaryTint)).toBeGreaterThanOrEqual(2.95);
  });
});

describe('the token module and the spec agree', () => {
  it('light palette matches the spec value for value', () => {
    expect({ ...lightPalette }).toEqual(specPalette('lightPalette'));
  });

  it('dark palette matches the spec value for value', () => {
    expect({ ...darkPalette }).toEqual(specPalette('darkPalette'));
  });
});
