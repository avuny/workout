# packages/contracts

Zod source of truth: schemas, enums, error codes, permission catalog, and the
module copy (en/ar) that a future user web must not re-type.

Commands: `pnpm typecheck` · `pnpm test` · `pnpm barrel:check` · `pnpm barrel:write`

## Layout

One folder per module under `src/<module>/`, with `index.ts` as its entry,
`errors.ts` for its stable failure codes, `locales/{en,ar}.ts` for its copy and
`copy.ts` for the shapes that copy is typed by. `src/index.ts` is generated from
those folders by `scripts/generate-barrel.mjs`; do not hand-edit it.

## Adding, renaming or removing a module

1. Create or rename the folder with its `index.ts`.
2. Run `pnpm barrel:write` from this package.
3. Run `pnpm test`. `src/barrel.test.ts` fails if `src/index.ts` and the folders
   disagree, and `src/locales-parity.test.ts` fails if a module's `en` and `ar`
   copy do not carry the same keys.

A module that exists but is missing from the barrel is a module nobody can
import, and a line left behind after a rename points at nothing. Neither is
visible in a diff that touches one module, so the barrel is checked rather than
reviewed.
