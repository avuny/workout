import Ionicons from '@expo/vector-icons/Ionicons';

/**
 * The kit's icon glyph (§11: a field is a field, a brand is a brand mark).
 * Screens name the glyph and its colour role; the icon font itself lives
 * behind this one component so a screen never imports it directly — which
 * also keeps jsdom render tests honest: they mock this module, because
 * rendering the real icon font component throws outside a device.
 */
export function KitIcon({
  name,
  size = 20,
  color,
}: {
  name: 'mail-outline' | 'person-outline' | 'lock-closed-outline' | 'eye-outline' | 'eye-off-outline' | 'logo-google' | 'logo-apple';
  size?: number;
  color: string;
}) {
  return <Ionicons name={name} size={size} color={color} />;
}
