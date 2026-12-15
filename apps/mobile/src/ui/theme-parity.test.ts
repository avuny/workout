import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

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

const COLOUR = /#[0-9a-fA-F]{3,8}\b|\brgba?\(/;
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
    const offenders = sourceFiles(srcRoot)
      .map((file) => file.slice(packageRoot.length + 1))
      .filter((file) => file !== 'src/ui/tokens.ts')
      .filter((file) => !RAW_COLOUR_ALLOWLIST.includes(file))
      .filter((file) => COLOUR.test(readFileSync(join(packageRoot, file), 'utf8')));
    expect(offenders, 'move the colour into src/ui/tokens.ts').toEqual([]);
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

  it.skipIf(!existsSync(join(packageRoot, 'global.css')))(
    'global.css declares the same colour names as the token module, in both themes',
  () => {
    const css = readFileSync(join(packageRoot, 'global.css'), 'utf8');
    const names = [...css.matchAll(/--color-([a-z0-9-]+)\s*:/g)].map((m) => m[1]);
    const expected = Object.keys(lightPalette).map((name) =>
      name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`),
    );
    expect([...new Set(names)].sort()).toEqual(expected.sort());
  });
});
