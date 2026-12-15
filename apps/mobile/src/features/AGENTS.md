# src/features - checklist before you open a PR

Read `apps/mobile/AGENTS.md` first. This is the short version, one line per rule.

- [ ] The feature is `src/features/<feature>/` and nothing outside imports its
      internals: only `<feature>/index.ts` is public.
- [ ] `<feature>/index.ts` exports components and types, never API hooks.
- [ ] `types.ts` re-exports contract types; no request or response shape is
      restated here.
- [ ] `<feature>-api.ts` is the only file importing `src/api/generated`,
      `src/api/mutator` or `src/api/config`, and it normalizes responses.
- [ ] `lib/` is pure and does not import the api layer; a `.test.ts` sits beside
      each file.
- [ ] Pure views take `copy` and data. Containers own `t()`, the api calls, the
      router and dialog state.
- [ ] Every folder has an `index.ts`; siblings import `../lib`, `../components`.
- [ ] `list/`, `forms/`, `details/` exist only where the feature has them.
- [ ] Styling: no new `StyleSheet.create`, no raw colours, logical properties
      only (`*Start`/`*End`, `textAlign: 'center'`).
- [ ] Strings: no literals in JSX; `en` and `ar` key sets identical.
- [ ] `docs/modules/<module>/PROGRESS.md` updated in this PR.
- [ ] Captures for a UI change from the exact head, or stated as owed.
- [ ] Typecheck, lint and the full suite run at the exact head.
