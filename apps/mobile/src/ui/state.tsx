import { ActivityIndicator, View } from 'react-native';
import { Button } from './button';
import { Text } from './text';
import { useTheme } from './theme';
import { useTranslation } from '../i18n/use-translation';

/**
 * Screen-state shells (#65 slice 2): loading, empty and error. Each one
 * is a full-height, centred block so a screen has no excuse to render
 * a bare spinner or a blank page, and each carries an accessible label
 * for the state rather than only a visual.
 */
export function LoadingScreen({ message }: { message?: string }) {
  const theme = useTheme();
  const t = useTranslation();
  const label = message ?? t('common.loading');
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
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
        {label}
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
  title?: string;
  body?: string | null;
  retryLabel?: string;
  onRetry: () => void;
}) {
  const theme = useTheme();
  const t = useTranslation();
  const heading = title ?? t('common.somethingWentWrong');
  const retry = retryLabel ?? t('common.tryAgain');
  return (
    <View
      accessibilityRole="alert"
      accessibilityLabel={heading}
      style={{
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        gap: theme.spacing.sm,
        padding: theme.spacing.xl,
      }}
    >
      <Text variant="title" tone="danger">
        {heading}
      </Text>
      {body ? (
        <Text variant="body" tone="muted">
          {body}
        </Text>
      ) : null}
      <View style={{ paddingTop: theme.spacing.sm }}>
        <Button title={retry} onPress={onRetry} variant="secondary" />
      </View>
    </View>
  );
}
