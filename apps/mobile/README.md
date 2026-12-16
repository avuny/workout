# apps/mobile

Expo mobile. Local DB source of truth; sync background, entitlement-gated.

## Commands
- `pnpm --filter . dev` (from app dir) or root `pnpm dev`
  Opens in Expo Go (simulator: press `i`, phone: scan the QR). No dev client is needed - every native dependency here is inside Expo Go's SDK 54 set.
- `pnpm typecheck` · `pnpm test` · `pnpm lint`

Scaffold only; features land per docs/spec.md build order.

## API URL
`EXPO_PUBLIC_API_URL` (see `.env.example`) sets the backend base URL
at build time. Unset means the deployed Worker
(`https://workout-server.khaledeveloper.workers.dev`), so the app works
on a phone and in Expo Go with no setup. Point it at
`http://localhost:8787` in `.env` to run against `wrangler dev`, and
restart with `expo start -c` - the value is inlined at bundle time, so a
running server keeps the old one.
