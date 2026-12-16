import type {
  Entitlements,
  SyncChange,
  SyncPullChange,
  SyncPullRequest,
  SyncPullResponse,
  SyncPushRequest,
  SyncPushResponse,
} from '@avuny/workout-contracts';
import { hasFeature } from '@avuny/workout-entitlements';
import {
  ackOutboxEntries,
  listPendingOutbox,
  recordOutboxAttempt,
  SYNCED_ENTITIES,
  withRemoteApply,
  type OutboxDb,
  type OutboxEntry,
} from './outbox';

/**
 * Sync push/pull engine (Slice 8, #16), built against the contract
 * shape confirmed by avuny on sync issue #18 (comment 7745894637).
 *
 * The local DB stays the source of truth: screens read/write
 * locally, this engine only drains the durable outbox (foundation,
 * PR #52) and applies pulled changes back into the same tables.
 *
 * Transport is injected, host-adapter style (books sync pattern):
 * the production adapter (`sync-api.ts`, wired by `runner.ts` on
 * launch/foreground) is the Orval generated client, one mutator,
 * one base URL — no hand-rolled fetch or per-file `API_BASE_URL`
 * (owner correction 7745095255), responses contract-validated,
 * non-200 throws into the backoff below. Live sync is still not
 * claimed: server persistence is in-memory-first until the Neon
 * migration + Worker redeploy owner steps land, and the
 * two-device demo is owed with them.
 *
 * Entitlement gate: without the `sync` feature (checked through
 * entitlements, never a plan name) `syncOnce` is a no-op and the
 * transport is never called — nothing is sent, the app stays
 * fully local.
 */
export interface SyncTransport {
  push(request: SyncPushRequest): Promise<SyncPushResponse>;
  pull(request: SyncPullRequest): Promise<SyncPullResponse>;
}

export interface SyncEngineDeps {
  db: OutboxDb;
  transport: SyncTransport;
  /** Effective entitlements right now (cache/grace already applied). */
  getEntitlements: () => Promise<Entitlements>;
  /** Outbox entries per push batch. Default 100. */
  batchSize?: number;
  /** Transport attempts per call before giving up. Default 3. */
  maxAttempts?: number;
  /** First backoff delay; doubles each retry. Default 1000ms. */
  baseDelayMs?: number;
  sleep?: (ms: number) => Promise<void>;
  now?: () => Date;
}

export type SyncResult =
  | { status: 'skipped-no-entitlement'; pushed: 0; pulled: 0 }
  | {
      status: 'ok';
      pushed: number;
      pulled: number;
      /** Pull cursor persisted in sync_state after this run. */
      cursor: string;
      serverTime: string;
    }
  | {
      status: 'push-failed' | 'pull-failed';
      pushed: number;
      pulled: number;
      error: string;
    };

const defaultSleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

function toChange(entry: OutboxEntry): SyncChange {
  const entity = SYNCED_ENTITIES.find((e) => e.table === entry.entityType);
  if (!entity) {
    // listPendingOutbox already filters to SYNCED_ENTITIES; this is
    // the belt to that braces, so an unknown entity_type can never
    // be cast onto the wire, rejected by the server, and left
    // blocking the head of the drain order.
    throw new Error(`unknown sync entity_type: ${entry.entityType}`);
  }
  const updatedAt = entry.payload.updated_at;
  return {
    table: entity.table as SyncChange['table'],
    recordId: entry.entityId,
    operation: entry.operation,
    payload: entry.payload,
    idempotencyKey: entry.id,
    clientUpdatedAt:
      typeof updatedAt === 'string' ? updatedAt : entry.createdAt,
  };
}

async function readPullCursor(db: OutboxDb): Promise<string | null> {
  const row = await db.getFirstAsync<{ pull_cursor: string | null }>(
    'SELECT pull_cursor FROM sync_state WHERE id = 1;',
  );
  return row?.pull_cursor ?? null;
}

async function writePullCursor(
  db: OutboxDb,
  cursor: string,
  at: string,
): Promise<void> {
  await db.runAsync(
    'UPDATE sync_state SET pull_cursor = ?, updated_at = ? WHERE id = 1;',
    [cursor, at],
  );
}

/**
 * Apply one pulled change to its local table.
 *
 * Last-write-wins is on server time (`serverUpdatedAt` is
 * authoritative; `clientUpdatedAt` is the originating device's
 * clock and informational only), so this never compares device
 * clocks: a local row stamped ahead of an incoming change by a
 * fast clock must still accept the server's change, or the cursor
 * advances past it and the devices diverge permanently.
 *
 * The one local state that wins over a pull is a pending outbox
 * entry for the same record: that edit has not reached the server
 * yet, and when it is pushed the server accepts it after (so by
 * server time, over) the change being pulled now — it then echoes
 * back on a later pull. Gating on the outbox is deterministic and
 * clock-free. Skipping the pulled change is safe for the same
 * reason: the pending push supersedes it on the server.
 *
 * Columns are whitelisted from SYNCED_ENTITIES, never taken from
 * the payload's own keys — that whitelist is the only thing
 * keeping pulled keys out of the generated SQL. A payload without
 * its record `id` (or with a different one) is malformed: throw,
 * so the caller does not advance the pull cursor past a change
 * that was never applied, instead of silently skipping it.
 * Returns true when the row was written.
 */
async function applyPullChange(
  db: OutboxDb,
  change: SyncPullChange,
): Promise<boolean> {
  const entity = SYNCED_ENTITIES.find((e) => e.table === change.table);
  if (!entity) {
    throw new Error(`unknown sync table on pull: ${change.table}`);
  }
  if (change.payload.id !== change.recordId) {
    throw new Error(
      `pulled ${change.table} change ${change.recordId} has no matching payload id`,
    );
  }
  const pending = await db.getFirstAsync<{ id: string }>(
    `SELECT id FROM sync_outbox
     WHERE entity_type = ? AND entity_id = ? AND acked_at IS NULL
     LIMIT 1;`,
    [entity.table, change.recordId],
  );
  if (pending) return false;

  const columns = entity.columns.filter((c) => c in change.payload);
  const placeholders = columns.map(() => '?').join(', ');
  const updates = columns
    .filter((c) => c !== 'id')
    .map((c) => `${c} = excluded.${c}`)
    .join(', ');
  const onConflict = updates
    ? `ON CONFLICT(id) DO UPDATE SET ${updates}`
    : 'ON CONFLICT(id) DO NOTHING';
  await db.runAsync(
    `INSERT INTO ${entity.table} (${columns.join(', ')})
     VALUES (${placeholders})
     ${onConflict};`,
    columns.map((c) => change.payload[c] ?? null),
  );
  return true;
}

export function createSyncEngine(deps: SyncEngineDeps) {
  const batchSize = deps.batchSize ?? 100;
  const maxAttempts = deps.maxAttempts ?? 3;
  const baseDelayMs = deps.baseDelayMs ?? 1000;
  const sleep = deps.sleep ?? defaultSleep;
  const now = deps.now ?? (() => new Date());

  /** Retry with exponential backoff; safe to repeat (same keys). */
  async function withRetry<T>(call: () => Promise<T>): Promise<T> {
    let lastError: unknown;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        return await call();
      } catch (error) {
        lastError = error;
        if (attempt < maxAttempts) {
          await sleep(baseDelayMs * 2 ** (attempt - 1));
        }
      }
    }
    throw lastError;
  }

  async function syncOnce(): Promise<SyncResult> {
    const entitlements = await deps.getEntitlements();
    if (!hasFeature(entitlements, 'sync')) {
      // No sync feature = nothing sent, transport untouched.
      return { status: 'skipped-no-entitlement', pushed: 0, pulled: 0 };
    }

    let pushed = 0;
    // Drain the outbox in record order, batch by batch. Only keys
    // the server accepted are acked; the rest stay pending with
    // their persisted idempotency keys for the next run.
    for (;;) {
      const batch = await listPendingOutbox(deps.db, batchSize);
      if (batch.length === 0) break;
      let response: SyncPushResponse;
      try {
        response = await withRetry(() =>
          deps.transport.push({ changes: batch.map(toChange) }),
        );
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        for (const entry of batch) {
          await recordOutboxAttempt(deps.db, entry.id, message);
        }
        return { status: 'push-failed', pushed, pulled: 0, error: message };
      }
      const acceptedKeys = new Set(response.acceptedKeys);
      const accepted = batch.filter((e) => acceptedKeys.has(e.id));
      await ackOutboxEntries(
        deps.db,
        accepted.map((e) => e.id),
        now().toISOString(),
      );
      pushed += accepted.length;
      if (accepted.length < batch.length) {
        // Partial (or no) accept: only the accepted keys are
        // acked. The rest stay pending with their persisted keys,
        // an attempt recorded, and the drain stops here instead
        // of re-pushing the rejected head in a loop this run;
        // the next run retries them. Pull still proceeds — a
        // pending local edit is protected from it by
        // applyPullChange's outbox gate.
        for (const entry of batch) {
          if (!acceptedKeys.has(entry.id)) {
            await recordOutboxAttempt(
              deps.db,
              entry.id,
              'not accepted by server',
            );
          }
        }
        break;
      }
    }

    // Pull since the persisted cursor. The push response cursor is
    // deliberately not stored as the pull cursor: jumping to it
    // could skip other devices' changes interleaved before it.
    // Own changes echo back on pull and apply idempotently.
    const cursor = await readPullCursor(deps.db);
    let pull: SyncPullResponse;
    try {
      pull = await withRetry(() => deps.transport.pull({ cursor }));
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return { status: 'pull-failed', pushed, pulled: 0, error: message };
    }
    let pulled = 0;
    await withRemoteApply(deps.db, async () => {
      for (const change of pull.changes) {
        if (await applyPullChange(deps.db, change)) pulled++;
      }
    });
    await writePullCursor(deps.db, pull.nextCursor, now().toISOString());
    return {
      status: 'ok',
      pushed,
      pulled,
      cursor: pull.nextCursor,
      serverTime: pull.serverTime,
    };
  }

  return { syncOnce };
}
