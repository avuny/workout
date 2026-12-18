/**
 * Vitest stand-in for `react-native-safe-area-context` (issue 65). The real
 * package ships sources vitest cannot parse (`SyntaxError: Unexpected token
 * 'typeof'` at import), so any suite rendering a screen that reads insets
 * died before its first assertion once the tabs layout started taking the
 * top inset itself. Tests alias the package here (vitest.config.ts); a suite
 * that pins a specific inset still mocks the package with its own values.
 * Zero insets are the jsdom truth: there is no status bar to clear, and the
 * real inset is capture evidence at the exact head.
 */
import type { ReactNode } from 'react';

export function useSafeAreaInsets(): {
  top: number;
  bottom: number;
  left: number;
  right: number;
} {
  return { top: 0, bottom: 0, left: 0, right: 0 };
}

export function SafeAreaProvider({
  children,
}: {
  children?: ReactNode;
}): ReactNode {
  return children;
}

export function SafeAreaView({
  children,
}: {
  children?: ReactNode;
}): ReactNode {
  return children;
}
