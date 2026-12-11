import {
  InMemorySlideImageStorage,
  InMemorySlideRepository,
  createSlideService,
  type SlideService,
} from '@avuny/workout-slides';
import {
  InMemoryAdminAuthRepository,
  type AdminAuthRepository,
} from './modules/admin-auth/repository';
import { createAdminAuthService, type AdminAuthService } from './modules/admin-auth/service';

// Single composition root. Wire db/services here; no per-module deps files.
export interface Deps {
  slides: SlideService;
  adminAuth: AdminAuthService;
  adminAuthRepository: AdminAuthRepository;
}

export interface ServerEnv {
  APP_ENV?: string;
  NODE_ENV?: string;
  DATABASE_URL?: string;
  /** Seed path for the admin account: the first admin is created from these. */
  ADMIN_EMAIL?: string;
  ADMIN_PASSWORD?: string;
}

const LOCAL_ENVS = new Set(['development', 'dev', 'test', 'local']);

function processEnv(): ServerEnv {
  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process
    ?.env;
  return {
    APP_ENV: env?.APP_ENV,
    NODE_ENV: env?.NODE_ENV,
    DATABASE_URL: env?.DATABASE_URL,
    ADMIN_EMAIL: env?.ADMIN_EMAIL,
    ADMIN_PASSWORD: env?.ADMIN_PASSWORD,
  };
}

/**
 * Fail closed, same rule as the mobile API: the in-memory admin repository, the
 * in-memory slide repository and the local image adapter are dev/test only.
 * Outside an explicit development/test environment this throws rather than
 * quietly serving admin accounts from per-isolate memory. Production waits for
 * Postgres and a storage provider, both owner decisions, bound here only.
 */
export const createDeps = async (env: ServerEnv = processEnv()): Promise<Deps> => {
  const appEnv = (env.APP_ENV ?? env.NODE_ENV ?? '').toLowerCase();
  if (!LOCAL_ENVS.has(appEnv)) {
    throw new Error(
      'Refusing to start: no production admin repository, slide repository or image ' +
        'storage is bound. Set APP_ENV=development for local dev/test, or provision ' +
        'Postgres (DATABASE_URL) and an image storage provider and bind them in createDeps().',
    );
  }
  const adminAuthRepository = new InMemoryAdminAuthRepository();
  const adminAuth = createAdminAuthService({ repository: adminAuthRepository });

  // Documented seed path. In dev the in-memory store starts empty, so the admin
  // account is created from ADMIN_EMAIL/ADMIN_PASSWORD at boot when both are set.
  // With a database the same call runs once and creates nothing afterwards.
  if (env.ADMIN_EMAIL && env.ADMIN_PASSWORD) {
    const { created } = await adminAuth.seed({ email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD });
    if (created) console.info(`[platform-server] seeded admin account ${env.ADMIN_EMAIL}`);
  }

  return {
    slides: createSlideService({
      repository: new InMemorySlideRepository(),
      storage: new InMemorySlideImageStorage(),
    }),
    adminAuth,
    adminAuthRepository,
  };
};
