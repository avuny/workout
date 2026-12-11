import {
  InMemorySlideImageStorage,
  InMemorySlideRepository,
  createSlideService,
  type SlideService,
} from '@avuny/workout-slides';

// Single composition root. Wire db/services here; no per-module deps files.
export interface Deps {
  slides: SlideService;
}

export interface ServerEnv {
  APP_ENV?: string;
  NODE_ENV?: string;
  DATABASE_URL?: string;
}

const LOCAL_ENVS = new Set(['development', 'dev', 'test', 'local']);

function processEnv(): ServerEnv {
  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process
    ?.env;
  return { APP_ENV: env?.APP_ENV, NODE_ENV: env?.NODE_ENV, DATABASE_URL: env?.DATABASE_URL };
}

/**
 * Fail closed, same rule as the mobile API: the in-memory repository and the
 * local image adapter are dev/test only. Outside an explicit development/test
 * environment this throws rather than quietly serving admin data from
 * per-isolate memory. Production waits for Postgres and a storage provider,
 * both owner decisions, bound here and nowhere else.
 */
export const createDeps = (env: ServerEnv = processEnv()): Deps => {
  const appEnv = (env.APP_ENV ?? env.NODE_ENV ?? '').toLowerCase();
  if (!LOCAL_ENVS.has(appEnv)) {
    throw new Error(
      'Refusing to start: no production slide repository or image storage is bound. ' +
        'Set APP_ENV=development for local dev/test, or provision Postgres ' +
        '(DATABASE_URL) and an image storage provider and bind them in createDeps().',
    );
  }
  return {
    slides: createSlideService({
      repository: new InMemorySlideRepository(),
      storage: new InMemorySlideImageStorage(),
    }),
  };
};
