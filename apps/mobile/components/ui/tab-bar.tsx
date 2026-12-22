import { Pressable, View } from 'react-native';
import { Text } from './text';

export interface TabBarItem {
  key: string;
  label: string;
  /** Icon slot: the app passes its own icon component, this shell sizes it. */
  icon?: (active: boolean) => React.ReactNode;
}

/**
 * Tab bar shell (#65 slice 2). Presentational and router-free on
 * purpose: expo-router owns navigation, this owns what a tab looks
 * like, its 44pt target, and its selected state for assistive tech.
 * (#250: class layer — border-t the hairline in border-border,
 * bg-background, py-1 spacing.xs, min-h-11 the 44pt target, gap-1
 * spacing.xs — the values the token style objects carried.)
 */
export function TabBar({
  items,
  activeKey,
  onSelect,
}: {
  items: TabBarItem[];
  activeKey: string;
  onSelect: (key: string) => void;
}) {
  return (
    <View
      accessibilityRole="tablist"
      className="flex-row border-t border-border bg-background py-1"
    >
      {items.map((item) => {
        const active = item.key === activeKey;
        return (
          <Pressable
            key={item.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={item.label}
            onPress={() => onSelect(item.key)}
            className="min-h-11 flex-1 items-center justify-center gap-1"
          >
            {item.icon ? item.icon(active) : null}
            <Text variant="caption" tone={active ? 'primary' : 'muted'}>
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
