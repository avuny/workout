import {
  syncPullResponseSchema,
  syncPushResponseSchema,
  type Limit,
  type SyncChange,
  type SyncPullRequest,
  type SyncPullResponse,
  type SyncPushRequest,
  type SyncPushResponse,
  type SyncRejectedChange,
} from '@avuny/workout-contracts';
import { hasFeature } from '@avuny/workout-entitlements';
import {
  LimitExceededError,
  type EntitlementsService,
} from '../entitlements/service';
import type { SyncRepository, SyncStore } from './repository';

/**
 * Domain-tier sync service (Slice 8 server slice, #16). The mobile
 * engine (PR #68) already speaks this contract; this is the server
 * half it was built against:
 *
 * - Entitlement gate first: without the `sync` feature (checked
 *   through entitlements, never a plan name) push and pull refuse
 *   with `FEATURE_NOT_ENABLED` and nothing is accepted or stored.
 * - Push is batched and idempotent: a change whose key was already
 *   recorded is accepted again without re-applying, so a retry
 *   after a lost response creates no duplicates.
 * - Last-write-wins per record on server time: the winning row is
 *   the last one the server accepted, stamped with server time;
 *   device clocks (`clientUpdatedAt`) never decide. Deletes are
 *   tombstones, stored and pulled like any other change.
 * - Partial acceptance: an over-limit create or an unpersistable
 *   payload rejects that one change with a typed reason; the rest
 *   of the batch still lands. Rejected keys are not recorded, so
 *   the retry after an upgrade is judged afresh.
 * - Over-limit creates are charged to the limit they name, with
 *   count and insert inside one repository transaction
 *   (`assertWithinLimit`, #15 slice 7, bound here).
 */
export class SyncFeatureNotEnabledError extends Error {
  readonly code = 'FEATURE_NOT_ENABLED' as const;
  readonly status = 403 as const;
  constructor() {
    super('Sync is not included in your current plan.');
    this.name = 'SyncFeatureNotEnabledError';
  }
}

export class SyncValidationError extends Error {
  readonly code = 'VALIDATION' as const;
  readonly status = 400 as const;
  constructor(message: string) {
    super(message);
    this.name = 'SyncValidationError';
  }
}

export interface SyncService {
  push(userId: string, request: SyncPushRequest): Promise<SyncPushResponse>;
  pull(userId: string, request: SyncPullRequest): Promise<SyncPullResponse>;
}

/** Limit a create in this table is charged to, if any. */
function limitForCreate(
  change: SyncChange,
): { limit: Limit; countWithin?: { column: string; value: unknown } } | null {
  switch (change.table) {
    case 'workout_templates':
      return { limit: 'max-templates' };
    case 'exercises':
      // Only custom exercises sync (catalog rows are rejected below),
      // so every accepted exercise create is a custom-exercise create.
      return { limit: 'max-custom-exercises' };
    case 'workout_exercises':
      return {
        limit: 'max-exercises-per-workout',
        countWithin: { column: 'workout_id', value: change.payload.workout_id },
      };
    default:
      return null;
  }
}

const truthy = (value: unknown): boolean => value === 1 || value === true;

/**
 * Payloads the server will not persist, judged per change. The
 * outbox already excludes catalog/example content and stamps the
 * owner; the server re-checks because client enforcement is UX,
 * server enforcement is truth.
 */
function payloadRejection(userId: string, change: SyncChange): string | null {
  const { payload } = change;
  if (payload.id !== change.recordId) {
    return 'Payload id does not match the record id.';
  }
  const owner = payload.owner_user_id;
  if (owner != null && owner !== userId) {
    return 'Payload owner does not match the authenticated user.';
  }
  if (change.table === 'exercises' && !truthy(payload.is_custom)) {
    return 'Catalog exercises are server content and do not sync up.';
  }
  if (change.table === 'workout_templates' && truthy(payload.is_example)) {
    return 'Example templates are app content and do not sync up.';
  }
  if (
    change.table === 'workout_exercises' &&
    typeof payload.workout_id !== 'string'
  ) {
    return 'Workout exercise payload is missing its workout_id.';
  }
  return null;
}

function parseCursor(cursor: string | null): number {
  if (cursor === null) return 0;
  if (!/^\d+$/.test(cursor)) {
    throw new SyncValidationError('Sync cursor is not recognised.');
  }
  return Number(cursor);
}

export function createSyncService(deps: {
  repository: SyncRepository;
  entitlements: EntitlementsService;
  now?: () => Date;
}): SyncService {
  const now = deps.now ?? (() => new Date());

  async function assertSyncEntitled(userId: string): Promise<void> {
    const entitlements = await deps.entitlements.getEntitlements(userId);
    if (!hasFeature(entitlements, 'sync')) {
      throw new SyncFeatureNotEnabledError();
    }
  }

  async function applyChange(
    store: SyncStore,
    userId: string,
    change: SyncChange,
    serverTime: string,
  ): Promise<SyncRejectedChange | null> {
    const rejection = payloadRejection(userId, change);
    if (rejection) {
      return {
        idempotencyKey: change.idempotencyKey,
        code: 'VALIDATION',
        message: rejection,
      };
    }

    const existing = await store.getRecord(userId, change.table, change.recordId);
    const isCreate =
      change.operation === 'upsert' &&
      change.payload.deleted_at == null &&
      (existing === null ||
        existing.operation === 'delete' ||
        existing.payload.deleted_at != null);
    const charge = isCreate ? limitForCreate(change) : null;
    if (charge) {
      const count = await store.countLive(userId, change.table, charge.countWithin);
      try {
        // Count and insert are in this same transaction: a
        // concurrent create cannot slip between them.
        await deps.entitlements.assertWithinLimit(userId, charge.limit, count);
      } catch (error) {
        if (error instanceof LimitExceededError) {
          return {
            idempotencyKey: change.idempotencyKey,
            code: error.code,
            message: error.message,
            limit: error.limit,
            cap: error.cap,
            count: error.count,
          };
        }
        throw error;
      }
    }

    const payload = { ...change.payload };
    if (change.operation === 'delete' && payload.deleted_at == null) {
      // Hard-delete tombstone: stamp the deletion with server time
      // so pull consumers see a tombstone, not a live row.
      payload.deleted_at = serverTime;
    }
    await store.putRecord({
      userId,
      table: change.table,
      recordId: change.recordId,
      operation: change.operation,
      payload,
      idempotencyKey: change.idempotencyKey,
      clientUpdatedAt: change.clientUpdatedAt,
      serverUpdatedAt: serverTime,
    });
    await store.markKeySeen(userId, change.idempotencyKey);
    return null;
  }

  return {
    async push(userId, request) {
      await assertSyncEntitled(userId);
      const serverTime = now().toISOString();
      const acceptedKeys: string[] = [];
      const rejected: SyncRejectedChange[] = [];
      const cursor = await deps.repository.transact(userId, async (store) => {
        for (const change of request.changes) {
          if (await store.hasSeenKey(userId, change.idempotencyKey)) {
            // Retry of an already-recorded change: accept again,
            // apply nothing. This is what makes push safe to repeat.
            acceptedKeys.push(change.idempotencyKey);
            continue;
          }
          const rejection = await applyChange(store, userId, change, serverTime);
          if (rejection) {
            rejected.push(rejection);
          } else {
            acceptedKeys.push(change.idempotencyKey);
          }
        }
        return store.currentSeq(userId);
      });
      return syncPushResponseSchema.parse({
        acceptedKeys,
        rejected,
        serverTime,
        cursor: String(cursor),
      });
    },

    async pull(userId, request) {
      await assertSyncEntitled(userId);
      const afterSeq = parseCursor(request.cursor);
      const rows = await deps.repository.listSince(userId, afterSeq);
      // Never advance past what was actually returned: a push that
      // lands after listSince must stay reachable from nextCursor.
      const nextSeq = rows.at(-1)?.seq ?? afterSeq;
      return syncPullResponseSchema.parse({
        changes: rows.map((row) => ({
          table: row.table,
          recordId: row.recordId,
          operation: row.operation,
          payload: row.payload,
          idempotencyKey: row.idempotencyKey,
          clientUpdatedAt: row.clientUpdatedAt,
          serverUpdatedAt: row.serverUpdatedAt,
        })),
        serverTime: now().toISOString(),
        nextCursor: String(nextSeq),
      });
    },
  };
}
