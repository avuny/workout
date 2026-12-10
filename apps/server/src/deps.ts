import { InMemoryAuthRepository } from './modules/auth/repository';
import { createAuthService, type AuthService, type VerificationMailer } from './modules/auth/service';

// Single composition root. Wire db/services here; no per-module deps files.
export interface Deps {
  authService: AuthService;
}

export interface ServerEnv {
  APP_ENV?: string;
  NODE_ENV?: string;
  DATABASE_URL?: string;
  EMAIL_PROVIDER?: string;
}

const LOCAL_ENVS = new Set(['development', 'dev', 'test', 'local']);

/**
 * STUB mailer for explicit development/test only: no email provider is
 * configured yet (owner/provider decision pending). It records nothing and
 * logs neither the address nor the token.
 */
const stubVerificationMailer: VerificationMailer = {
  async sendVerificationEmail(): Promise<void> {},
};

function processEnv(): ServerEnv {
  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process
    ?.env;
  return {
    APP_ENV: env?.APP_ENV,
    NODE_ENV: env?.NODE_ENV,
    DATABASE_URL: env?.DATABASE_URL,
    EMAIL_PROVIDER: env?.EMAIL_PROVIDER,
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
      mailer: stubVerificationMailer,
    }),
  };
};
