/**
 * Sync module (Slice 8, #16): durable outbox, push/pull engine,
 * generated-client transport, and launch/foreground runner.
 * Import the runner from here; engine/outbox internals stay
 * module-private except to their tests.
 */
export {
  runSyncOnce,
  syncOnLaunch,
  type SyncRunResult,
  type SyncRunnerDeps,
} from './runner';
