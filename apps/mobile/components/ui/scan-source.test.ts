import { describe, expect, it } from 'vitest';

import { stripComments } from './scan-source';

/**
 * The parity gate reads comments as code, which failed a correct file twice in
 * one day: a comment citing an issue as a hash number reads as a hex colour,
 * and a comment naming a banned class reads as that class. These prove both
 * directions of the fix - a comment stops counting, and a real literal in code
 * still counts - because a scan loosened without proof of what it still catches
 * is how a gate stops being a gate.
 *
 * The patterns are copied from theme-parity.test.ts on purpose: the point is
 * what that gate's regexes do to stripped and unstripped text.
 */
const COLOUR = /#[0-9a-fA-F]{3,8}\b|\brgba?\(/;
const PALETTE_CLASS =
  /\b(?:text|bg|border|ring|fill|stroke|from|to|via|shadow|outline|divide|placeholder|accent|caret|decoration)-(?:white|black|(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3})\b/;

describe('stripComments keeps comments out of the parity scans', () => {
  it('does not count a hash-number issue reference in a line comment', () => {
    const source = '// the same rule the guest action broke in #126\nconst x = 1;\n';
    expect(COLOUR.test(source)).toBe(true);
    expect(COLOUR.test(stripComments(source))).toBe(false);
  });

  it('does not count a banned class named in a block comment', () => {
    const source = '/* their destructive variant hardcodes text-white on the fill */\nconst x = 1;\n';
    expect(PALETTE_CLASS.test(source)).toBe(true);
    expect(PALETTE_CLASS.test(stripComments(source))).toBe(false);
  });

  it('does not count a banned class named in a JSX comment', () => {
    const source = 'const a = <View>{/* was shadow-black, now removed */}</View>;\n';
    expect(PALETTE_CLASS.test(source)).toBe(true);
    expect(PALETTE_CLASS.test(stripComments(source))).toBe(false);
  });

  it('still counts a real colour literal in code', () => {
    const source = "const edge = '#8E9481';\n";
    expect(COLOUR.test(stripComments(source))).toBe(true);
  });

  it('still counts a real rgba() call in code', () => {
    const source = 'const glow = rgba(133,204,22,0.16);\n';
    expect(COLOUR.test(stripComments(source))).toBe(true);
  });

  it('still counts a real palette class in a className string', () => {
    const source = "const cls = 'bg-red-500 text-foreground';\n";
    expect(PALETTE_CLASS.test(stripComments(source))).toBe(true);
  });

  it('keeps what follows a // inside a string, such as a URL', () => {
    const source = "const url = 'https://example.test/a'; const edge = '#abc';\n";
    const stripped = stripComments(source);
    expect(stripped).toContain("'https://example.test/a'");
    expect(COLOUR.test(stripped)).toBe(true);
  });

  it('keeps line count so a stack trace still points at the right line', () => {
    const source = 'a\n/* two\n   lines */\nb\n';
    expect(stripComments(source).split('\n')).toHaveLength(source.split('\n').length);
  });
});
