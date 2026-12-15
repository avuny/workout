# apps/mobile

Expo mobile. Local DB source of truth; sync background, entitlement-gated.

## Commands
- `pnpm --filter . dev` (from app dir) or root `pnpm dev`
- `pnpm typecheck` · `pnpm test` · `pnpm lint`

Scaffold only; features land per docs/spec.md build order.

## API URL
`EXPO_PUBLIC_API_URL` (see `.env.example`) sets the backend base URL
at build time; unset means `http://localhost:8787`. For a test APK
against the deployed Worker, set it to the Worker URL from
`docs/deploy.md` and rebuild.
