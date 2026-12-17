import Ionicons from '@expo/vector-icons/Ionicons';

/**
 * The kit's icon glyph (§11: a field is a field, a brand is a brand mark).
 * Screens name the glyph and its colour role; the icon font itself lives
 * behind this one component so a screen never imports it directly.
 * Rendering the real font component throws under jsdom, so vitest aliases
 * the package to a stub (vitest.config.ts, #106); glyph presence is
 * capture evidence at the exact head.
 */
export function KitIcon({
  name,
  size = 20,
  color,
}: {
  name:
    | 'mail-outline'
    | 'person-outline'
    | 'lock-closed-outline'
    | 'eye-outline'
    | 'eye-off-outline'
    | 'logo-google'
    | 'logo-apple'
    | 'logo-facebook'
    | 'alert-circle-outline'
    | 'checkmark-circle-outline';
  size?: number;
  color: string;
}) {
  return <Ionicons name={name} size={size} color={color} />;
}
