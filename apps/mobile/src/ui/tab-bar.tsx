import { Pressable, View } from 'react-native';
import { Text } from './text';
import { useTheme } from './theme';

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
  const theme = useTheme();
  return (
    <View
      accessibilityRole="tablist"
      style={{
        flexDirection: 'row',
        borderTopWidth: theme.border.hairline,
        borderTopColor: theme.color.border,
        backgroundColor: theme.color.background,
        paddingVertical: theme.spacing.xs,
      }}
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
            style={{
              flex: 1,
              minHeight: 44,
              alignItems: 'center',
              justifyContent: 'center',
              gap: theme.spacing.xs,
            }}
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
