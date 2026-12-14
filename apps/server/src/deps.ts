import { InMemoryAuthRepository } from './modules/auth/repository';
import { createAuthService, type AuthService, type OtpMailer } from './modules/auth/service';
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
  OTP_SECRET?: string;
}

const LOCAL_ENVS = new Set(['development', 'dev', 'test', 'local']);

/**
 * STUB mailer for explicit development/test only: no email provider is
 * configured yet (owner/provider decision pending). It records nothing and
 * logs neither the address nor the token.
 */
const stubOtpMailer: OtpMailer = {
  // Honest stub: reports not-sent so API/UI never claim delivery (Codex B5).
  async sendOtpEmail(): Promise<boolean> { return false; },
};

function processEnv(): ServerEnv {
  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process
    ?.env;
  return {
    APP_ENV: env?.APP_ENV,
    NODE_ENV: env?.NODE_ENV,
    DATABASE_URL: env?.DATABASE_URL,
    EMAIL_PROVIDER: env?.EMAIL_PROVIDER,
    OTP_SECRET: env?.OTP_SECRET,
  };
}

/**
 * Fail closed: the in-memory repository and stub mailer are dev/test only.
 * Outside an explicit development/test environment this throws instead of
 * silently serving accounts/sessions from per-isolate memory. Production
 * stays blocked until Postgres (DATABASE_URL + Drizzle repository) and a
 * real email provider are provisioned and bound here.
 */
export const createDeps = (env: ServerEnv = processEnv()): Deps => {
  const appEnv = (env.APP_ENV ?? env.NODE_ENV ?? '').toLowerCase();
  if (!LOCAL_ENVS.has(appEnv)) {
    throw new Error(
      'Refusing to start: no production auth repository/email provider is bound. ' +
        'Set APP_ENV=development for local dev/test, or provision Postgres ' +
        '(DATABASE_URL) and an email provider and bind them in createDeps().',
    );
  }
  return {
    authService: createAuthService({
      repository: new InMemoryAuthRepository(),
      mailer: stubOtpMailer,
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
