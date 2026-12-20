import { ActivityIndicator, View } from 'react-native';
import { Button } from './button';
import { Text } from './text';
import { useTheme } from './theme';

/**
 * Screen-state shells (#65 slice 2): loading, empty and error. Each one
 * is a full-height, centred block so a screen has no excuse to render
 * a bare spinner or a blank page, and each carries an accessible label
 * for the state rather than only a visual.
 *
 * Copy is required, never defaulted (#131): the primitive layer stays
 * decoupled from i18n, so a container passes already-translated strings
 * (the extracted defaults live in the catalogue as `common.*`).
 *
 * (#250: class layer — gap-3 is spacing.md, gap-2 spacing.sm, p-6
 * spacing.xl, pt-2 spacing.sm, bg-background the background role the
 * token style object carried. The spinner colour cannot take a class
 * and still reads the theme.)
 */
export function LoadingScreen({ message }: { message: string }) {
  const theme = useTheme();
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={message}
      className="flex-1 items-center justify-center gap-3 bg-background p-6"
    >
      <ActivityIndicator size="large" color={theme.color.primary} />
      <Text variant="body" tone="muted">
        {message}
      </Text>
    </View>
  );
}

export function EmptyStateView({
  title,
  body,
  actionLabel,
  onAction,
}: {
  title: string;
  body?: string | null;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View
      accessibilityLabel={title}
      className="flex-1 items-center justify-center gap-2 p-6"
    >
      <Text variant="title">{title}</Text>
      {body ? (
        <Text variant="body" tone="muted">
          {body}
        </Text>
      ) : null}
      {actionLabel && onAction ? (
        <View className="pt-2">
          <Button title={actionLabel} onPress={onAction} />
        </View>
      ) : null}
    </View>
  );
}

export function ErrorStateView({
  title,
  body,
  retryLabel,
  onRetry,
}: {
  title: string;
  body?: string | null;
  retryLabel: string;
  onRetry: () => void;
}) {
  return (
    <View
      accessibilityRole="alert"
      accessibilityLabel={title}
      className="flex-1 items-center justify-center gap-2 p-6"
    >
      <Text variant="title" tone="danger">
        {title}
      </Text>
      {body ? (
        <Text variant="body" tone="muted">
          {body}
        </Text>
      ) : null}
      <View className="pt-2">
        <Button title={retryLabel} onPress={onRetry} variant="secondary" />
      </View>
    </View>
  );
}
