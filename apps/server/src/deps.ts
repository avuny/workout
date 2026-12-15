import { InMemoryAuthRepository } from './modules/auth/repository';
import { createAuthService, type AuthService } from './modules/auth/service';
import { selectOtpMailer } from './modules/auth/resend-mailer';
import {
  InMemorySlideImageStorage,
  InMemorySlideRepository,
  createSlideService,
  type SlideService,
} from '@avuny/workout-slides';
import {
  CATALOG_SEED,
  CATALOG_SEED_VERSION,
  InMemoryCatalogRepository,
  createCatalogService,
  type CatalogService,
} from '@avuny/workout-catalog';

// Single composition root. Wire db/services here; no per-module deps files.
export interface Deps {
  authService: AuthService;
  slides: SlideService;
  catalog: CatalogService;
}

export interface ServerEnv {
  APP_ENV?: string;
  NODE_ENV?: string;
  DATABASE_URL?: string;
  EMAIL_PROVIDER?: string;
  RESEND_API_KEY?: string;
  EMAIL_FROM?: string;
  OTP_SECRET?: string;
}

const LOCAL_ENVS = new Set(['development', 'dev', 'test', 'local']);

function processEnv(): ServerEnv {
  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process
    ?.env;
  return {
    APP_ENV: env?.APP_ENV,
    NODE_ENV: env?.NODE_ENV,
    DATABASE_URL: env?.DATABASE_URL,
    EMAIL_PROVIDER: env?.EMAIL_PROVIDER,
    RESEND_API_KEY: env?.RESEND_API_KEY,
    EMAIL_FROM: env?.EMAIL_FROM,
    OTP_SECRET: env?.OTP_SECRET,
  };
}

/**
 * Fail closed: the in-memory repository and stub mailer are dev/test only.
 * Outside an explicit development/test environment this throws instead of
 * silently serving accounts/sessions from per-isolate memory. Production
 * stays blocked until Postgres (DATABASE_URL + Drizzle repository) is
 * provisioned and bound here. Email is Resend (owner decision
 * 2026-12-15): selectOtpMailer fails closed naming RESEND_API_KEY /
 * EMAIL_FROM outside local dev; the honest stub is local-only.
 */
export const createDeps = (env: ServerEnv = processEnv()): Deps => {
  const appEnv = (env.APP_ENV ?? env.NODE_ENV ?? '').toLowerCase();
  // Resolve the mailer first so missing Resend config in production
  // fails with the named vars, not a generic boot error.
  const mailer = selectOtpMailer(env, LOCAL_ENVS.has(appEnv));
  if (!LOCAL_ENVS.has(appEnv)) {
    throw new Error(
      'Refusing to start: no production auth repository is bound. ' +
        'Set APP_ENV=development for local dev/test, or provision Postgres ' +
        '(DATABASE_URL) and bind the Drizzle repository in createDeps().',
    );
  }
  return {
    authService: createAuthService({
      repository: new InMemoryAuthRepository(),
      mailer,
      otpSecret: env.OTP_SECRET,
    }),
    // Onboarding slides (#10): in-memory repository and the local image
    // storage adapter. No database and no upload provider are provisioned,
    // and none may be invented here. The provider choice is an open
    // decision; when it is made, the real SlideImageStorage is bound in
    // this function and nothing else changes.
    slides: createSlideService({
      repository: new InMemorySlideRepository(),
      storage: new InMemorySlideImageStorage(),
    }),
    // Exercise catalog (#11): seeded in-memory repository, dev/test only
    // like slides. Postgres binding waits on provisioning; the seed IDs
    // match the mobile bundled seed so deltas update local rows in place.
    catalog: createCatalogService({
      repository: new InMemoryCatalogRepository(CATALOG_SEED, CATALOG_SEED_VERSION),
    }),
  };
};
