import {
  CATALOG_SEED,
  CATALOG_SEED_VERSION,
  InMemoryCatalogRepository,
  createCatalogService,
  type CatalogService,
} from '@avuny/workout-catalog';
import {
  InMemorySlideImageStorage,
  InMemorySlideRepository,
  createSlideService,
  type SlideService,
} from '@avuny/workout-slides';
import {
  createDb,
  DrizzleAuditRepository,
  DrizzlePlansRepository,
  InMemoryAuditRepository,
  InMemoryPlansRepository,
  type AuditRepository,
  type PlansRepository,
} from '@avuny/workout-db';
import {
  InMemoryAdminAuthRepository,
  type AdminAuthRepository,
} from './modules/admin-auth/repository';
import { createAdminAuthService, type AdminAuthService } from './modules/admin-auth/service';
import { createAuditLog, type AuditLog } from './modules/audit/log';
import { createOverrideService, type OverrideService } from './modules/overrides/service';
import { createPlanService, type PlanService } from './modules/plans/service';

// Single composition root. Wire db/services here; no per-module deps files.
export interface Deps {
  slides: SlideService;
  catalog: CatalogService;
  adminAuth: AdminAuthService;
  adminAuthRepository: AdminAuthRepository;
  /** Audit trail for admin mutations (#27 gap 7); Postgres when DATABASE_URL is set. */
  audit: AuditLog;
  /** Plan definitions (#27 plans/limits); Postgres when DATABASE_URL is set. */
  plans: PlanService;
  /** Per-user overrides (#15 slice 4); same store as plans (migration `0005`). */
  overrides: OverrideService;
  /** Resolved APP_ENV, so callers can tell a local run from a deployed one. */
  appEnv: string;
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

/** True for an explicit development/test run; deployed environments are not. */
export const isLocalEnv = (appEnv: string | undefined): boolean =>
  LOCAL_ENVS.has((appEnv ?? '').toLowerCase());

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
 * quietly serving admin accounts from per-isolate memory. Plans/overrides
 * and the audit trail are the exceptions that now bind for real: with
 * `DATABASE_URL` set they read/write the shared Postgres store
 * (migrations `0005`/`0009`); without it they use in-memory stores.
 * Production still waits for the admin/slide repositories and a storage
 * provider, bound here only.
 */
export const createDeps = async (env: ServerEnv = processEnv()): Promise<Deps> => {
  // Worker bindings win; the process environment fills anything they do not
  // carry, so `pnpm dev` with exported variables behaves like deployed bindings.
  env = {
    ...processEnv(),
    ...Object.fromEntries(Object.entries(env).filter(([, value]) => value !== undefined)),
  };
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

  // One-time seed, and only that. ADMIN_EMAIL/ADMIN_PASSWORD create the first
  // admin account; once it exists, boot does nothing to it. Changing the two
  // values later does NOT change that account's password. There is no default
  // for either value, and setting one without the other is a configuration
  // error rather than a half-seed.
  const hasEmail = Boolean(env.ADMIN_EMAIL);
  const hasPassword = Boolean(env.ADMIN_PASSWORD);
  if (hasEmail !== hasPassword) {
    throw new Error(
      'Refusing to start: ADMIN_EMAIL and ADMIN_PASSWORD must be set together or not at all. ' +
        'Setting one alone would half-seed an admin account.',
    );
  }
  if (env.ADMIN_EMAIL && env.ADMIN_PASSWORD) {
    const { created } = await adminAuth.seed({ email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD });
    console.info(
      created
        ? `[platform-server] created the first admin account ${env.ADMIN_EMAIL} from ADMIN_EMAIL/ADMIN_PASSWORD`
        : `[platform-server] admin account ${env.ADMIN_EMAIL} already exists; the seed values are ignored and its password is unchanged`,
    );
  }

  // One shared plans/overrides store for both services, so a plan edit
  // and an override grant bump the same config version clients cache on.
  // The audit trail binds to the same database when one is configured
  // (#27 gap 7), so it survives restarts and spans instances.
  const db = env.DATABASE_URL ? createDb(env.DATABASE_URL) : null;
  const plansRepository: PlansRepository = db
    ? new DrizzlePlansRepository(db)
    : new InMemoryPlansRepository();
  const auditRepository: AuditRepository = db
    ? new DrizzleAuditRepository(db)
    : new InMemoryAuditRepository();
  if (env.DATABASE_URL) {
    console.info(
      '[platform-server] plans/overrides/audit bound to Postgres (DATABASE_URL set); ' +
        'admin auth and slides remain in-memory dev/test stores',
    );
  }
  const plans = createPlanService({ repository: plansRepository });
  return {
    appEnv,
    slides: createSlideService({
      repository: new InMemorySlideRepository(),
      storage: new InMemorySlideImageStorage(),
    }),
    // Exercise catalog (#11): seeded in-memory repository, dev/test only like
    // slides. The public delta route in apps/server seeds the same rows; the
    // shared Postgres binding (owner decision) is what makes an admin edit
    // here reach phones, and it binds in both composition roots only.
    catalog: createCatalogService({
      repository: new InMemoryCatalogRepository(CATALOG_SEED, CATALOG_SEED_VERSION),
    }),
    adminAuth,
    adminAuthRepository,
    audit: createAuditLog({ repository: auditRepository }),
    plans,
    overrides: createOverrideService({ plans, repository: plansRepository }),
  };
};
