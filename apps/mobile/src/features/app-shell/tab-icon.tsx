import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentType } from 'react';
import { ACTIVE_TINT, INACTIVE_TINT, type TabDefinition } from './tabs';

type GlyphProps = { name: string; size: number; color: string };

/** One tab-bar glyph, tinted by whether its tab is the active one. */
export function TabBarIcon({
  tab,
  focused,
  color,
  size,
  Glyph = Ionicons as unknown as ComponentType<GlyphProps>,
}: {
  tab: TabDefinition;
  focused: boolean;
  color?: string;
  size: number;
  Glyph?: ComponentType<GlyphProps>;
}) {
  return <Glyph name={tab.icon} size={size} color={color ?? (focused ? ACTIVE_TINT : INACTIVE_TINT)} />;
}
