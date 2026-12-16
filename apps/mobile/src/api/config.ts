/**
 * Single source for the API base URL.
 *
 * Metro/Expo inlines EXPO_PUBLIC_* variables at bundle time ONLY for
 * literal `process.env.EXPO_PUBLIC_API_URL` member access. Reading it
 * through globalThis or any other indirection silently yields
 * undefined on device and falls back to the default below — that shipped
 * once (sign-in "Could not reach the server" in the test APK, 15 Dec 2026).
 * Keep the literal access here and import API_BASE_URL everywhere;
 * config.test.ts guards against indirection returning.
 *
 * The default is the deployed dev Worker, not localhost. A fallback that only
 * works on the machine the developer is sitting at fails as "Could not reach
 * the server" on every phone, and in every `expo start` that has no .env —
 * which is how it presented on 15 and 16 Dec. localhost is now the opt-in:
 * set EXPO_PUBLIC_API_URL=http://localhost:8787 in apps/mobile/.env to run
 * against `wrangler dev` (docs/deploy.md).
 */
export const DEPLOYED_API_URL = 'https://workout-server.khaledeveloper.workers.dev';

export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL ?? DEPLOYED_API_URL;
