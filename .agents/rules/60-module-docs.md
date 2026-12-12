# Module docs — spec, PROGRESS, captures

Owner direction 2026-12-12: workout adopts the `avuny/books` docs structure.
Specs Khaled supplies live in the repo as module docs, not only in issues or
chat. Every module/slice has exactly one home:

```text
docs/modules/<module>/
  spec.md        what and why: scope, rules, data, contracts, acceptance
  PROGRESS.md    what is done, what is next, evidence (updated every PR)
  captures/      UI evidence from the exact head (see captures/README.md)
```

Start from `docs/templates/MODULE-SPEC.md` and
`docs/templates/MODULE-PROGRESS.md` (adapted from books
`docs/templates/`). Index: `docs/modules/README.md`.

## Rules for agents

1. **Read before you type:** root `AGENTS.md`, `.agents/rules/`,
   `docs/memory/board.md`, sync issue #18, then your module's `spec.md`
   (sections 1–3 plus your phase) and `PROGRESS.md`, then your issue body
   and every comment on it.
2. **Update `PROGRESS.md` in every PR that touches the module** — same PR,
   never a standalone docs/evidence PR (anti-loop rule). Tick a task only
   when its "done when" is true and the evidence is in the verification
   log. Update the status board, counts and **Next action** with every
   change, so the next agent resumes from the file, not from chat.
3. **Check what you have done against `PROGRESS.md`** before claiming a
   slice or task done: acceptance criteria in `spec.md`, each mapped to a
   run, a capture or a quoted response on the exact head. A code read
   alone is never evidence.
4. **Captures:** UI changes ship captures in `captures/` from the exact
   head, inspected image-by-image, named and labelled per
   `captures/README.md`. Device-only behaviour (kill/relaunch, offline
   relaunch) needs a device recording or an explicit owner waiver recorded
   as a `dev`→`main` release gate in `PROGRESS.md` — never silently
   substituted with a web export.
5. **Spec changes are decisions.** Never silently edit `spec.md` to match
   code. Log the decision/deviation in `PROGRESS.md` (decision log /
   deviations) and, if it changes scope, contracts or an owner decision,
   raise it on sync #18 first. The spec wins over memory on disagreement;
   the memory file is then the bug.
6. **New module = new folder** from the templates in the same PR that
   starts the module (`.agents/workflows/new-module.md` step 8), plus a row
   in `docs/modules/README.md`.
7. **Naming:** module folders are lowercase kebab-case (`auth`,
   `onboarding`, `exercises`, `workouts`, `routines`); the progress file is
   `PROGRESS.md` (uppercase, books convention); the spec file is `spec.md`.
   Do not create a second `progress.md` beside it.
8. Owner-only items (dev→main, production, secrets, billing/storage
   providers, capture waivers) are recorded in `PROGRESS.md` as blocked
   with owner and need, and escalated on sync #18 — never decided in docs.
