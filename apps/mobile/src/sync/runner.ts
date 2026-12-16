import type { Entitlements } from '@avuny/workout-contracts';
import { getLocalSqlite } from '../db/client';
import { loadEffectiveEntitlements } from '../entitlements';
import {
  expoSecureTokenStore,
  loadLocalSession,
  refreshSessionToken,
  type LocalSession,
} from '../features/auth';
import {
  createSyncEngine,
  type SyncResult,
  type SyncTransport,
} from './engine';
import type { OutboxDb } from './outbox';
import { createSyncTransport } from './sync-api';

/**
 * Production sync wiring (Slice 8, #16 transport swap): binds the
 * merged push/pull engine to the local DB (source of truth), the
 * effective-entitlements gate, the stored session, and the
 * generated-client transport, and runs it in the background on
 * launch/foreground. Never blocks UI and never throws to the
 * caller: offline, signed-out, and unentitled all resolve to a
 * skipped/failed result with local data untouched. Without the
 * `sync` entitlement feature the engine sends nothing (checked
 * through entitlements, never a plan name); guests never reach
 * the engine at all.
 */
export type SyncRunResult =
  | SyncResult
  | { status: 'skipped-no-session'; pushed: 0; pulled: 0 }
  | { status: 'error'; pushed: 0; pulled: 0; error: string };

export interface SyncRunnerDeps {
  loadSession: () => Promise<LocalSession | null>;
  db: OutboxDb;
  transport: SyncTransport;
  /** Effective entitlements for the session owner (cache/grace applied). */
  loadEntitlements: (ownerUserId: string) => Promise<Entitlements>;
}

export async function runSyncOnce(
  deps: SyncRunnerDeps,
): Promise<SyncRunResult> {
  const session = await deps.loadSession().catch(() => null);
  if (!session) {
    return { status: 'skipped-no-session', pushed: 0, pulled: 0 };
  }
  const engine = createSyncEngine({
    db: deps.db,
    transport: deps.transport,
    getEntitlements: () => deps.loadEntitlements(session.userId),
  });
  return engine.syncOnce();
}

/** Single-flight: launch + foreground share one run. */
let inFlight: Promise<SyncRunResult> | null = null;

/**
 * Launch/foreground sync against the real local DB, session,
 * entitlement cache, and generated client. Background only —
 * callers fire and forget; the result is for tests/logging.
 */
export function syncOnLaunch(): Promise<SyncRunResult> {
  inFlight ??= runProductionSync().finally(() => {
    inFlight = null;
  });
  return inFlight;
}

async function runProductionSync(): Promise<SyncRunResult> {
  try {
    const [sqlite, tokens] = await Promise.all([
      getLocalSqlite(),
      expoSecureTokenStore(),
    ]);
    const db: OutboxDb = {
      runAsync: (sql, params) => sqlite.runAsync(sql, [...params] as never[]),
      getAllAsync: (sql, params) =>
        sqlite.getAllAsync(sql, [...(params ?? [])] as never[]),
      getFirstAsync: (sql, params) =>
        sqlite.getFirstAsync(sql, [...(params ?? [])] as never[]),
    };
    return await runSyncOnce({
      loadSession: () => loadLocalSession(),
      db,
      transport: createSyncTransport({
        getToken: () => tokens.get(),
        refreshToken: (staleToken) => refreshSessionToken(tokens, staleToken),
      }),
      loadEntitlements: (ownerUserId) => loadEffectiveEntitlements(ownerUserId),
    });
  } catch (error) {
    return {
      status: 'error',
      pushed: 0,
      pulled: 0,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}
