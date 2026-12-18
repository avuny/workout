/**
 * The direction a piece of content is written in, read from the content
 * itself rather than from the layout it sits in (#179).
 *
 * English exercise names inside an Arabic screen must lay out left to
 * right from the content column's own start edge; Arabic content in the
 * same row must lay out right to left. The screen's direction belongs to
 * the chrome, not to the data, so the data carries its own.
 */
export type ContentDirection = 'ltr' | 'rtl';

/** Hebrew, Arabic, Syriac, Thaana, NKo, Samaritan, Arabic Supplement and
 * Extended-A, Arabic Presentation Forms A and B. */
const RTL = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/;

/** Latin (including Latin-1 and Extended), Greek, Cyrillic, Armenian. */
const LTR = /[A-Za-z\u00C0-\u024F\u0370-\u058F]/;

/**
 * The first strong directional character decides, which is what the
 * Unicode bidirectional algorithm does for a paragraph. A string with no
 * strong character at all (digits, punctuation, emoji) is `ltr`, the
 * platform default.
 */
export function contentDirection(text: string): ContentDirection {
  for (const character of text) {
    if (RTL.test(character)) return 'rtl';
    if (LTR.test(character)) return 'ltr';
  }
  return 'ltr';
}
