/**
 * Single source for the API base URL.
 *
 * Metro/Expo inlines EXPO_PUBLIC_* variables at bundle time ONLY for
 * literal `process.env.EXPO_PUBLIC_API_URL` member access. Reading it
 * through globalThis or any other indirection silently yields
 * undefined on device and falls back to localhost — that shipped once
 * (sign-in "Could not reach the server" in the test APK, 15 Dec 2026).
 * Keep the literal access here and import API_BASE_URL everywhere;
 * config.test.ts guards against indirection returning.
 */
export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8787';
