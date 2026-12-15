/**
 * Files that predate the mobile boundary rules in `eslint.config.mjs`.
 *
 * This list only shrinks. Adding an entry is how a rule stops being a rule, so
 * `src/eslint-boundary.test.ts` pins the count: delete a file's entry when the
 * file is fixed, and lower the number in the same commit.
 */
export const BOUNDARY_ALLOWLIST = [
  'apps/mobile/app/_layout.tsx',
  'apps/mobile/app/(tabs)/_layout.tsx',
  'apps/mobile/app/index.tsx',
  'apps/mobile/src/db/migrations.sqlite.test.ts',
  'apps/mobile/src/features/auth/lib/session.ts',
  'apps/mobile/src/features/onboarding/slide-carousel.tsx',
  'apps/mobile/app/(auth)/forgot-password.tsx',
  'apps/mobile/app/(auth)/sign-in.tsx',
  'apps/mobile/app/(auth)/sign-up.tsx',
  'apps/mobile/app/(auth)/verify-email.tsx',
  'apps/mobile/app/(tabs)/measure.tsx',
  'apps/mobile/src/entitlements/api.ts',
];
