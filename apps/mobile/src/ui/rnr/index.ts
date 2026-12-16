/**
 * react-native-reusables primitives, vendored for the Log In spike (issue 18,
 * Khaled 2026-12-16). Upstream: github.com/founded-labs/react-native-reusables,
 * commit 7df9e76, `registry/uniwind/components/ui/`. Each file's header names
 * what was changed from upstream and why; nothing here is verbatim except
 * `utils.ts` and the parts of `text.tsx`/`label.tsx` that needed no mapping.
 */
export { Button, buttonTextVariants, buttonVariants, type ButtonProps } from './button';
export { Input } from './input';
export { Label } from './label';
export { Text, TextClassContext } from './text';
export { cn } from './utils';
