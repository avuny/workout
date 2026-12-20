import { Pressable, View, type ViewProps } from 'react-native';
import { Card } from './card';
import { Separator } from './separator';
import { Text } from './text';

/**
 * List shells (#65 slice 2), adapted from the books `data-list` card and
 * menu patterns: a titled row with an optional trailing slot, a group
 * that draws separators between rows, and a menu row that looks
 * pressable because it is. (#250: class layer — gap-3 is spacing.md,
 * gap-1 spacing.xs, gap-2 spacing.sm, px-3 spacing.md, min-h-11 the
 * 44pt touch target the token style object carried.)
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
  const body = (
    <View className="flex-row items-center gap-3">
      <View className="flex-1 gap-1">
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

export function DataList({ children, className, ...rest }: ViewProps) {
  const items = Array.isArray(children) ? children : [children];
  return (
    <View {...rest} className={`gap-2 ${className ?? ''}`}>
      {items.map((child, index) => (
        <View key={index} className="gap-2">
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
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className="min-h-11 flex-row items-center justify-between gap-3 px-3"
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
