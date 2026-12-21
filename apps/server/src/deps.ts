import { createDb, DrizzlePlansRepository, sql } from '@avuny/workout-db';
import { InMemoryAuthRepository } from './modules/auth/repository';
import {
  DrizzleAuthRepository,
  DrizzleGuestClaimRepository,
} from './modules/auth/drizzle-repository';
import { selectOtpMailer } from './modules/auth/resend-mailer';
import { createAuthService, type AuthService } from './modules/auth/service';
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
import {
  InMemoryEntitlementsRepository,
  PlansEntitlementsRepository,
} from './modules/entitlements/repository';
import {
  createEntitlementsService,
  type EntitlementsService,
} from './modules/entitlements/service';
import { InMemorySyncRepository } from './modules/sync/repository';
import { createSyncService, type SyncService } from './modules/sync/service';

// Single composition root. Wire db/services here; no per-module deps files.
export interface Deps {
  authService: AuthService;
  slides: SlideService;
  catalog: CatalogService;
  entitlements: EntitlementsService;
  sync: SyncService;
  /** Extra CORS origins from CORS_ORIGINS (comma-separated), may be empty. */
  corsOrigins: string[];
  /** Readiness probe for /health: 'memory' locally, DB ping in production. */
  checkDb: () => Promise<'memory' | 'up' | 'down'>;
}

/**
 * Every variable the server reads. Names only — values are set by the
 * owner (docs/deploy.md, apps/server/.env.example). Secrets go through
 * `wrangler secret put`, never into wrangler.jsonc or the repo.
 */
export interface ServerEnv {
  APP_ENV?: string;
  NODE_ENV?: string;
  /** Neon pooled connection string. Secret. Required in production. */
  DATABASE_URL?: string;
  /** HMAC key for OTP codes, min 32 chars. Secret. Required in production. */
  OTP_SECRET?: string;
  /** Resend API key. Secret. Required in production. */
  RESEND_API_KEY?: string;
  /** Verified Resend sender. Set by owner (secret put). Required in production. */
  EMAIL_FROM?: string;
  /** Optional; if set must be "resend" (the only provider). */
  EMAIL_PROVIDER?: string;
  /** Comma-separated extra browser origins for CORS. Plain var, optional. */
  CORS_ORIGINS?: string;
}

const LOCAL_ENVS = new Set(['development', 'dev', 'test', 'local']);
const OTP_SECRET_MIN_LENGTH = 32;

function processEnv(): ServerEnv {
  const env = (
    globalThis as { process?: { env?: Record<string, string | undefined> } }
  ).process?.env;
  return {
    APP_ENV: env?.APP_ENV,
    NODE_ENV: env?.NODE_ENV,
    DATABASE_URL: env?.DATABASE_URL,
    OTP_SECRET: env?.OTP_SECRET,
    RESEND_API_KEY: env?.RESEND_API_KEY,
    EMAIL_FROM: env?.EMAIL_FROM,
    EMAIL_PROVIDER: env?.EMAIL_PROVIDER,
    CORS_ORIGINS: env?.CORS_ORIGINS,
  };
}

function parseCorsOrigins(raw: string | undefined): string[] {
  return (raw ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
}

/**
 * Fail closed with named variables (books POS_PIN_PEPPER lesson: a
 * generic 500 after deploy helps nobody). Production binds the Drizzle
 * repositories on Neon and the Resend mailer; anything missing or too
 * short is named in the error, values never are. Local dev/test keeps
 * the in-memory repository and stub mailer.
 */
export const createDeps = (env: ServerEnv = processEnv()): Deps => {
  const appEnv = (env.APP_ENV ?? env.NODE_ENV ?? '').toLowerCase();
  const corsOrigins = parseCorsOrigins(env.CORS_ORIGINS);
  const slides = createSlideService({
    repository: new InMemorySlideRepository(),
    storage: new InMemorySlideImageStorage(),
  });
  const catalog = createCatalogService({
    repository: new InMemoryCatalogRepository(
      CATALOG_SEED,
      CATALOG_SEED_VERSION,
    ),
  });
  // Local dev/test: seeded in-memory (Free/Pro defaults), same pattern
  // as catalog/slides. Production below binds the shared Postgres
  // plans store (migration 0005) platform-server writes to.
  const entitlements = createEntitlementsService({
    repository: new InMemoryEntitlementsRepository(),
  });
  // Sync persistence is in-memory-first (#16 server slice, confirmed
  // #18 7747999264): the Drizzle schema + migration 0008 are named
  // in packages/db, but applying them to Neon and the Worker
  // redeploy are Khaled's owner items, so no durable/live sync is
  // claimed until the production repository binding lands.
  //
  // The default in-memory store REFUSES push and pull (503
  // `SYNC_NOT_PERSISTED`, see SyncNotPersistedError). That is
  // deliberate and it is not a placeholder to remove: a store that
  // accepted a batch and forgot it on restart would leave the device
  // having acked rows the server no longer has, and the device never
  // sends an acked row again. When the Drizzle repository lands it is
  // bound here in place of this one, and the refusal goes with it.
  const sync = createSyncService({
    repository: new InMemorySyncRepository(),
    entitlements,
  });

  if (LOCAL_ENVS.has(appEnv)) {
    return {
      authService: createAuthService({
        repository: new InMemoryAuthRepository(),
        // Honest stub unless Resend is fully configured locally.
        mailer: selectOtpMailer(env, true),
        otpSecret: env.OTP_SECRET,
      }),
      slides,
      catalog,
      entitlements,
      sync,
      corsOrigins,
      checkDb: async () => 'memory',
    };
  }

  if (appEnv !== 'production') {
    throw new Error(
      'Refusing to start: APP_ENV is unset or unrecognised. Set APP_ENV=production ' +
        'for the deployed Worker (wrangler.jsonc vars) or APP_ENV=development for local dev.',
    );
  }

  const missing: string[] = [];
  if (!env.DATABASE_URL) missing.push('DATABASE_URL');
  if (!env.OTP_SECRET) missing.push('OTP_SECRET');
  if (!env.RESEND_API_KEY) missing.push('RESEND_API_KEY');
  if (!env.EMAIL_FROM) missing.push('EMAIL_FROM');
  if (missing.length > 0) {
    throw new Error(
      `Refusing to start: missing required production variables: ${missing.join(', ')}. ` +
        'Set each with `wrangler secret put <NAME>` (see docs/deploy.md).',
    );
  }
  if ((env.OTP_SECRET as string).length < OTP_SECRET_MIN_LENGTH) {
    throw new Error(
      `Refusing to start: OTP_SECRET must be at least ${OTP_SECRET_MIN_LENGTH} characters. ` +
        'Generate a fresh one (docs/deploy.md) and set it with `wrangler secret put OTP_SECRET`.',
    );
  }

  const db = createDb(env.DATABASE_URL as string);
  // Plans/overrides read from the shared Postgres store (migration
  // 0005): an admin grant or plan edit on platform-server resolves
  // here with the shared config version as the ETag cache key. Sync
  // gates and limit-checks against this same instance.
  const prodEntitlements = createEntitlementsService({
    repository: new PlansEntitlementsRepository(new DrizzlePlansRepository(db)),
  });
  return {
    authService: createAuthService({
      repository: new DrizzleAuthRepository(db),
      claimRepository: new DrizzleGuestClaimRepository(db),
      mailer: selectOtpMailer(env, false),
      otpSecret: env.OTP_SECRET,
    }),
    // Slides/catalog stay seeded in-memory for this deploy: catalog is
    // read-only seed data; slide writes do not persist yet (image
    // storage provider still undecided). Named in docs/deploy.md.
    slides,
    catalog,
    entitlements: prodEntitlements,
    // In-memory-first, as above: durable sync persistence waits on
    // migration 0008 being applied to Neon (Khaled) and the Drizzle
    // repository binding. Until that binding exists this store refuses
    // push and pull rather than accepting changes it would lose on the
    // next restart (503 `SYNC_NOT_PERSISTED`).
    sync: createSyncService({
      repository: new InMemorySyncRepository(),
      entitlements: prodEntitlements,
    }),
    corsOrigins,
    checkDb: async () => {
      try {
        await db.execute(sql`select 1`);
        return 'up';
      } catch (error) {
        // Name/message only, never the connection string: the first
        // production db-down was undebuggable because this was swallowed.
        console.error(
          'Health check DB ping failed:',
          error instanceof Error
            ? `${error.name}: ${error.message}`
            : 'unknown error',
        );
        return 'down';
      }
    },
  };
};
