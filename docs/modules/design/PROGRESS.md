# Design system (mobile)

Update in every PR touching this module; tick only with exact-head evidence.

| Ticket | Issue | State |
|---|---|---|
| P2-DS-T1 | #65 | Slice 1 built (agent-011): tokens with light and dark palettes, theme provider, primitives (Text, Button, Input, Card, Badge, Separator, Skeleton), render tests 19. Device captures owed |
| P2-DS-T2 | #65 | Missing: form kit (FormField, FormSelect, FormTextArea, SubmitButton, FormError) |
| P2-DS-T3 | #65 | Missing: list and state shells (DataList card/index/menu, LoadingScreen, EmptyState shell) |
| P2-DS-T4 | #65 | Missing: tab bar shell |
| P2-DS-T5 | #65 | Missing: auth screens on the layer (slice 2) |
| P2-DS-T6 | #65 | Missing: device capture path. The repo has no device or emulator, so the acceptance bar (device screenshots en/ar from the exact head) cannot be produced by any agent today |

## Verification log

- 15 Dec 2026: slice 1 (agent-011, #65). Patterns audited in `avuny/avuny-books` `feat/user` at `d5c5cdba5ff10c989c2bfd71f2b77b7c892f4820` (`apps/mobile-app`, 248 files) and adapted rather than copied: token shape and primitive set taken, values and components written for workout. Evidence on the branch head: `src/ui` 19 tests, full mobile suite 63 files/341, `tsc --noEmit` clean, ESLint clean on `src/ui`. Fail-checks: hardcoding a colour in `Text` fails 4 tests, a physical `textAlign` fails the direction guard, and letting a disabled `Button` fire fails its inertness test. Not claimed: device captures (no device or emulator in this environment) and any screen migration.
