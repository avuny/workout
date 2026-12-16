import { Platform, TextInput } from 'react-native';

import { cn } from './utils';

/**
 * Input, from react-native-reusables (upstream 7df9e76,
 * `registry/uniwind/components/ui/input.tsx`), vendored for the Log In spike
 * (issue 18, Khaled 2026-12-16).
 *
 * Changed from upstream:
 * - border-input -> border-input-border, and the dark variant likewise. In
 *   shadcn `input` is the border colour; in this repo the input role is the
 *   field's fill, because that is what the mockups use it for, and the edge is
 *   a separate role named input-border. Vendored verbatim, the field's edge
 *   would paint almost the same colour as the field behind it.
 * - A 5% black drop shadow literal is dropped, and shadow-sm stays.
 *
 * Provisional, like button.tsx: if the screen survives, the input role earns
 * its shadcn meaning and this mapping goes away.
 */
function Input({
  className,
  ...props
}: React.ComponentProps<typeof TextInput> & React.RefAttributes<TextInput>) {
  return (
    <TextInput
      className={cn(
        'dark:bg-input/30 border-input-border bg-background text-foreground flex h-10 w-full min-w-0 flex-row items-center rounded-md border px-3 py-1 text-base leading-5 shadow-sm sm:h-9',
        props.editable === false &&
          cn(
            'opacity-50',
            Platform.select({ web: 'disabled:pointer-events-none disabled:cursor-not-allowed' })
          ),
        Platform.select({
          web: cn(
            'placeholder:text-muted-foreground selection:bg-primary selection:text-primary-foreground outline-none transition-[color,box-shadow] md:text-sm',
            'focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]',
            'aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive'
          ),
          native: 'placeholder:text-muted-foreground/50',
        }),
        className
      )}
      {...props}
    />
  );
}

export { Input };
