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
 */
export function LoadingScreen({ message }: { message: string }) {
  const theme = useTheme();
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={message}
      style={{
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        gap: theme.spacing.md,
        padding: theme.spacing.xl,
        backgroundColor: theme.color.background,
      }}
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
  const theme = useTheme();
  return (
    <View
      accessibilityLabel={title}
      style={{
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        gap: theme.spacing.sm,
        padding: theme.spacing.xl,
      }}
    >
      <Text variant="title">{title}</Text>
      {body ? (
        <Text variant="body" tone="muted">
          {body}
        </Text>
      ) : null}
      {actionLabel && onAction ? (
        <View style={{ paddingTop: theme.spacing.sm }}>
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
  const theme = useTheme();
  return (
    <View
      accessibilityRole="alert"
      accessibilityLabel={title}
      style={{
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        gap: theme.spacing.sm,
        padding: theme.spacing.xl,
      }}
    >
      <Text variant="title" tone="danger">
        {title}
      </Text>
      {body ? (
        <Text variant="body" tone="muted">
          {body}
        </Text>
      ) : null}
      <View style={{ paddingTop: theme.spacing.sm }}>
        <Button title={retryLabel} onPress={onRetry} variant="secondary" />
      </View>
    </View>
  );
}
