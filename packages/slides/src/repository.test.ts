import { InMemorySlideRepository } from './repository';
import { runSlideRepositoryContract } from './repository-contract';

/**
 * The in-memory implementation runs the shared contract today. The Drizzle
 * implementation in `drizzle-repository.ts` joins this suite with
 * `runSlideRepositoryContract('postgres', () => new DrizzleSlideRepository(testDb))`
 * once a database is reachable; it is not bound or exercised here because no
 * database exists in this environment and none may be provisioned.
 */
runSlideRepositoryContract('in-memory', async () => new InMemorySlideRepository());
