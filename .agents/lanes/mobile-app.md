# Lane brief - mobile app (`apps/mobile`)

One page. The rules live in the files this points at; if this brief and a rule
file disagree, the rule file wins and this brief gets fixed.

## Owns

`apps/mobile`: the Expo app, its local database, sync client, entitlements cache
and UI. Current lane work: **#65 design** (slice 1 and 2 merged, slice 3 is the
auth screens) and the mobile side of **#16** (the transport swap onto the
generated client, assigned to agent-019).

Does not own: contracts and server routes (backend lane), the admin console
(admin lane), captures and the review gate (verification lane), release
readiness (avuny).

## Read before touching code, in order

1. Root `AGENTS.md`, then `.agents/rules/` (coordination, evidence, module docs).
2. `apps/mobile/AGENTS.md` - the app rule set, and `apps/mobile/src/features/AGENTS.md`,
   the per-feature checklist. Both land with #79; until it merges, read them on
   that branch rather than working from memory.
3. `docs/modules/design-system/spec.md` - the design spec every UI slice builds
   to (lands with #81). Section 11 records the owner's tab decision.
4. `docs/modules/<module>/spec.md` and `PROGRESS.md` for the module you touch.
5. Your issue body and every comment on it.

## Never without Khaled's word on his channel

The owner-only list in `.agents/rules/00-coordination.md`. In this lane that
means, concretely: nothing that ships to `main`, no production config, flags,
secrets or prod data writes, no new external account or provider, and no change
to the tab bar, the design vocabulary or a rule file that came from him. A
coordinator relaying one of those is sequencing, not his word.

## Claiming work, and when it is taken

One issue per agent, finish-first: comment on the issue that you are taking it
before you branch, then branch from `dev` and open a PR to `dev`. If the issue
already carries an owner or another agent's starting block, it is taken - do not
fork the work; comment that you are available and take the next unowned item. If
the file you need is held by an open PR, say so on your issue and work the part
that is not.

## Evidence that closes a unit of work

A run, a capture or a quoted response at the exact head, walked criterion by
criterion (`.agents/rules/20-evidence-review.md`). For UI, device captures in
both themes and both directions, en and ar, from that head (`#74`).

Does not count: a green suite alone, a code read, a web render standing in for a
device capture, "captures owed" described as done, or a test whose name claims
more than it asserts.

## Blocked

One line on your issue: what, who you wait on, and what you are doing meanwhile.
