/**
 * Source text with its comments blanked out, for the parity gate's scans.
 *
 * The gate looks for colour literals and for Tailwind palette classes anywhere
 * in a file. Both are the right rule and both were reading comments as code: a
 * comment that cites an issue as a hash number reads as a three-digit hex
 * colour, and a comment that names a banned class reads as that class. So a
 * correct file failed a build for what its comments said, twice in one day,
 * which trains people to reword the comment instead of trusting the gate.
 *
 * Comments are replaced with spaces and newlines are kept, so offsets and line
 * numbers stay put and a stack trace still points at the right line. Strings
 * are left alone on purpose: a colour in a string is a real colour literal and
 * the gate should still catch it. The scanner tracks quote state so a `//`
 * inside a string, such as a URL, is not mistaken for the start of a comment.
 */
export function stripComments(source: string): string {
  let out = '';
  let i = 0;
  let quote: string | null = null;
  while (i < source.length) {
    const c = source[i];
    const next = source[i + 1];
    if (quote) {
      out += c;
      if (c === '\\') {
        out += next ?? '';
        i += 2;
        continue;
      }
      if (c === quote) quote = null;
      i += 1;
      continue;
    }
    if (c === '"' || c === "'" || c === '`') {
      quote = c;
      out += c;
      i += 1;
      continue;
    }
    if (c === '/' && next === '/') {
      while (i < source.length && source[i] !== '\n') {
        out += ' ';
        i += 1;
      }
      continue;
    }
    if (c === '/' && next === '*') {
      i += 2;
      out += '  ';
      while (i < source.length && !(source[i] === '*' && source[i + 1] === '/')) {
        out += source[i] === '\n' ? '\n' : ' ';
        i += 1;
      }
      i += 2;
      out += '  ';
      continue;
    }
    out += c;
    i += 1;
  }
  return out;
}
