import { cva, type VariantProps } from 'class-variance-authority';
import { Platform, Pressable } from 'react-native';

import { TextClassContext } from './text';
import { cn } from './utils';

/**
 * Button, from react-native-reusables (upstream 7df9e76,
 * `registry/uniwind/components/ui/button.tsx`), vendored for the Log In spike
 * (issue 18, Khaled 2026-12-16).
 *
 * Changed from upstream, every change a role mapping and none of them
 * cosmetic. theme-parity.test.ts bans Tailwind palette classes outright, and
 * this repo has no `secondary` or `accent` colour role:
 *
 * - The destructive variant's white label is now text-destructive-foreground:
 *   same intent, the label on a solid destructive fill, and ours flips to a
 *   dark ink in dark mode, which is the point of a role.
 * - A 5% black drop shadow literal is dropped, and shadow-sm stays. It was a
 *   literal and it is invisible on a phone.
 * - bg-secondary / text-secondary-foreground -> bg-muted / text-foreground.
 * - bg-accent / text-accent-foreground -> bg-muted / text-foreground.
 *
 * The last two are provisional on purpose. shadcn's secondary and accent are
 * the same neutral as muted by design, and our muted is the same value, so the
 * mapping is lossless today. Owning the roles properly means four new entries
 * in tokens.ts, global.css and the spec's tokens file, which is Khaled's record
 * of the design; that is the right change to make if he keeps this screen, not
 * before. Whoever owns them later deletes these three mappings.
 *
 * (The class names above are written without their dashes where the parity
 * test would otherwise read this comment as component code.)
 */
const buttonVariants = cva(
  cn(
    'group shrink-0 flex-row items-center justify-center gap-2 rounded-md shadow-sm',
    Platform.select({
      web: "focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive whitespace-nowrap outline-none transition-all focus-visible:ring-[3px] disabled:pointer-events-none [&_svg:not([class*='size-'])]:size-4 [&_svg]:pointer-events-none [&_svg]:shrink-0",
    })
  ),
  {
    variants: {
      variant: {
        default: cn('bg-primary active:bg-primary/90', Platform.select({ web: 'hover:bg-primary/90' })),
        destructive: cn(
          'bg-destructive active:bg-destructive/90 dark:bg-destructive/60',
          Platform.select({
            web: 'hover:bg-destructive/90 focus-visible:ring-destructive/20 dark:focus-visible:ring-destructive/40',
          })
        ),
        outline: cn(
          'border-border bg-background active:bg-muted dark:bg-input/30 dark:border-input-border dark:active:bg-input/50 border',
          Platform.select({
            web: 'hover:bg-muted dark:hover:bg-input/50',
          })
        ),
        secondary: cn('bg-muted active:bg-muted/80', Platform.select({ web: 'hover:bg-muted/80' })),
        ghost: cn('active:bg-muted dark:active:bg-muted/50', Platform.select({ web: 'hover:bg-muted dark:hover:bg-muted/50' })),
        link: '',
      },
      size: {
        default: cn('h-10 px-4 py-2 sm:h-9', Platform.select({ web: 'has-[>svg]:px-3' })),
        sm: cn('h-9 gap-1.5 rounded-md px-3 sm:h-8', Platform.select({ web: 'has-[>svg]:px-2.5' })),
        lg: cn('h-11 rounded-md px-6 sm:h-10', Platform.select({ web: 'has-[>svg]:px-4' })),
        icon: 'h-10 w-10 sm:h-9 sm:w-9',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

const buttonTextVariants = cva(
  cn(
    'text-foreground text-sm font-medium',
    Platform.select({ web: 'pointer-events-none transition-colors' })
  ),
  {
    variants: {
      variant: {
        default: 'text-primary-foreground',
        destructive: 'text-destructive-foreground',
        outline: cn(
          'group-active:text-foreground',
          Platform.select({ web: 'group-hover:text-foreground' })
        ),
        secondary: 'text-foreground',
        ghost: cn('group-active:text-foreground', Platform.select({ web: 'group-hover:text-foreground' })),
        link: cn(
          'text-primary group-active:underline',
          Platform.select({ web: 'underline-offset-4 hover:underline group-hover:underline' })
        ),
      },
      size: {
        default: '',
        sm: '',
        lg: '',
        icon: '',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

type ButtonProps = React.ComponentProps<typeof Pressable> &
  React.RefAttributes<typeof Pressable> &
  VariantProps<typeof buttonVariants>;

function Button({ className, variant, size, ...props }: ButtonProps) {
  return (
    <TextClassContext.Provider value={buttonTextVariants({ variant, size })}>
      <Pressable
        className={cn(props.disabled && 'opacity-50', buttonVariants({ variant, size }), className)}
        role="button"
        {...props}
      />
    </TextClassContext.Provider>
  );
}

export { Button, buttonTextVariants, buttonVariants };
export type { ButtonProps };
