/**
 * Vitest stand-in for @expo/vector-icons (#106). Rendering the real icon
 * font component throws under jsdom (it reaches for the native font
 * module), and a per-file vi.mock of the package did not reach it through
 * the screen import — the same shape as uniwind, so tests alias the
 * package here (vitest.config.ts). Glyph presence is capture evidence at
 * the exact head, not a jsdom assertion.
 */
export default function VectorIconStub(): null {
  return null;
}

/**
 * Named exports for the sets the screens import by name (`{ Feather }` from
 * the package root). They render nothing for the same reason the default does:
 * the real component reaches for the native font module, and a glyph is not
 * something a jsdom assertion can honestly claim - captures at an exact head
 * are where a glyph is checked.
 */
export function Feather(): null {
  return null;
}

export function FontAwesome(): null {
  return null;
}

export function Ionicons(): null {
  return null;
}
