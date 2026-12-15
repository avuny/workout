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
 * the production adapter is the Orval generated client, one
 * mutator, one base URL — no hand-rolled fetch or per-file
 * `API_BASE_URL` (owner correction 7745095255). The generated
 * client has no sync endpoints until the server slice lands its
 * `OpenAPIHono`/`createRoute` sync routes, so nothing here sends
 * live traffic yet; the engine is exercised against an in-test
 * fake implementing the confirmed contract. That is stated
 * plainly rather than claimed as live sync.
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
  const updatedAt = entry.payload.updated_at;
  return {
    // entity_type is the local table name, one of SYNCED_ENTITIES.
    table: entry.entityType as SyncChange['table'],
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
 * Apply one pulled change to its local table. Last-write-wins: a
 * local row newer than the change's client updated-at is kept (it
 * is already in the outbox and will win on the server by server
 * time when pushed); otherwise the pulled snapshot wins, including
 * `delete` tombstones. Columns are whitelisted from
 * SYNCED_ENTITIES, never taken from the payload's own keys.
 * Returns true when the row was written.
 */
async function applyPullChange(
  db: OutboxDb,
  change: SyncPullChange,
): Promise<boolean> {
  const entity = SYNCED_ENTITIES.find((e) => e.table === change.table);
  if (!entity) return false;
  const local = await db.getFirstAsync<{ updated_at: string }>(
    `SELECT updated_at FROM ${entity.table} WHERE id = ?;`,
    [change.recordId],
  );
  if (local && local.updated_at > change.clientUpdatedAt) return false;

  const columns = entity.columns.filter((c) => c in change.payload);
  if (!columns.includes('id')) return false;
  const placeholders = columns.map(() => '?').join(', ');
  const updates = columns
    .filter((c) => c !== 'id')
    .map((c) => `${c} = excluded.${c}`)
    .join(', ');
  await db.runAsync(
    `INSERT INTO ${entity.table} (${columns.join(', ')})
     VALUES (${placeholders})
     ON CONFLICT(id) DO UPDATE SET ${updates};`,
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
      const batchKeys = new Set(batch.map((e) => e.id));
      const accepted = response.acceptedKeys.filter((k) => batchKeys.has(k));
      await ackOutboxEntries(deps.db, accepted, now().toISOString());
      pushed += accepted.length;
      // No progress (server accepted none of this batch): stop
      // rather than loop; entries stay pending for the next run.
      if (accepted.length === 0) break;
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
