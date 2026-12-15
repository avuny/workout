/**
 * The house style the app already uses, in one place (#43).
 *
 * None of these are new design decisions. Every value is copied from screens
 * that already ship:
 *
 * - spacing: `padding: 24`, `padding: 16`, `gap: 12`, `gap: 8`, `gap: 4` in
 *   `features/app-shell/empty-state.tsx` and
 *   `features/history/components/history-list-view.tsx`
 * - type: `fontSize: 24 / 17 / 14` with weights `700 / 600` in the same files
 * - colour: the two text tints from `features/app-shell/tabs.ts`
 *
 * The auth screens were the only ones with no styles at all, so this file lets
 * them join the existing look rather than invent one. If a real design
 * direction lands later, it replaces this file and the screens follow it.
 */
export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const;

export const type = { body: 14, title: 17, heading: 24 } as const;

export const weight = { semibold: '600', bold: '700' } as const;

export const color = { text: '#111827', muted: '#6B7280' } as const;
