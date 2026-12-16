import { Text as RNText } from 'react-native';

import { cn } from './utils';

/**
 * Label, from react-native-reusables (upstream 7df9e76,
 * `registry/uniwind/components/ui/label.tsx`), vendored for the Log In spike
 * (issue 18, Khaled 2026-12-16).
 *
 * Changed from upstream: this is a plain `Text` rather than
 * `@rn-primitives/label`, for the same reason `text.tsx` dropped
 * `@rn-primitives/slot` - that package's ESM build ships raw JSX, which vitest
 * cannot parse. The visual result is the same class list; what is lost is the
 * primitive's press-to-focus behaviour, which this screen does not use (the
 * fields are focused by tapping the field). If a screen needs it, add the
 * primitive and a test transform exception in the same change.
 */
function Label({
  className,
  children,
  ...props
}: React.ComponentProps<typeof RNText>) {
  return (
    <RNText className={cn('text-foreground text-sm font-medium', className)} {...props}>
      {children}
    </RNText>
  );
}

export { Label };
