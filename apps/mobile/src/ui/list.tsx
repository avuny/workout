import { Pressable, View, type ViewProps } from 'react-native';
import { Card } from './card';
import { Separator } from './separator';
import { Text } from './text';
import { useTheme } from './theme';

/**
 * List shells (#65 slice 2), adapted from the books `data-list` card and
 * menu patterns: a titled row with an optional trailing slot, a group
 * that draws separators between rows, and a menu row that looks
 * pressable because it is.
 */
export function DataListCard({
  title,
  subtitle,
  trailing,
  onPress,
  accessibilityLabel,
}: {
  title: string;
  subtitle?: string | null;
  trailing?: string | null;
  onPress?: () => void;
  accessibilityLabel?: string;
}) {
  const theme = useTheme();
  const body = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md }}>
      <View style={{ flex: 1, gap: theme.spacing.xs }}>
        <Text variant="title">{title}</Text>
        {subtitle ? (
          <Text variant="body" tone="muted">
            {subtitle}
          </Text>
        ) : null}
      </View>
      {trailing ? (
        <Text variant="body" tone="muted">
          {trailing}
        </Text>
      ) : null}
    </View>
  );
  if (!onPress) return <Card>{body}</Card>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      onPress={onPress}
    >
      <Card>{body}</Card>
    </Pressable>
  );
}

export function DataList({ children, ...rest }: ViewProps) {
  const theme = useTheme();
  const items = Array.isArray(children) ? children : [children];
  return (
    <View {...rest} style={{ gap: theme.spacing.sm }}>
      {items.map((child, index) => (
        <View key={index} style={{ gap: theme.spacing.sm }}>
          {child}
          {index < items.length - 1 ? <Separator /> : null}
        </View>
      ))}
    </View>
  );
}

/** Row that reads as an action: label plus a chevron-free trailing slot. */
export function DataListMenuRow({
  label,
  detail,
  onPress,
}: {
  label: string;
  detail?: string | null;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={{
        minHeight: 44,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: theme.spacing.md,
        paddingHorizontal: theme.spacing.md,
      }}
    >
      <Text variant="body">{label}</Text>
      {detail ? (
        <Text variant="body" tone="muted">
          {detail}
        </Text>
      ) : null}
    </Pressable>
  );
}
