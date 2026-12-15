import { z } from 'zod';
import { uuidSchema } from '../common';
import { limitSchema } from '../entitlements';

/**
 * Sync wire contract (Slice 8, #16). Shape confirmed by avuny on
 * sync issue #18 (comment 7745894637) as proposed in 7745541062:
 * push a batch of changes -> accepted idempotency keys + server
 * time + cursor; pull since a cursor, tombstones included ->
 * changes + server time + next cursor.
 *
 * Conditions from that confirmation, encoded here and in the mobile
 * engine: entitlement-gated (no `sync` feature = nothing sent),
 * generated client only (no hand-rolled fetch), server time is
 * authoritative for cursor ordering, and records carry client
 * UUIDs with `updated_at`/`deleted_at` in the payload snapshot.
 *
 * The payload is the local row snapshot (snake_case columns, as
 * captured by the outbox triggers in the sync foundation, PR #52).
 * It stays an open record at the wire level because each synced
 * table has its own column set; the server slice validates per
 * table before persisting.
 */

/** Local tables whose rows sync. Mirrors SYNCED_ENTITIES in mobile. */
export const syncTableSchema = z.enum([
  'exercises',
  'workouts',
  'workout_exercises',
  'workout_sets',
  'workout_templates',
  'workout_template_exercises',
  'workout_template_sets',
]);
export type SyncTable = z.infer<typeof syncTableSchema>;

export const syncOperationSchema = z.enum(['upsert', 'delete']);
export type SyncOperation = z.infer<typeof syncOperationSchema>;

/** Row snapshot: snake_case columns, including updated_at/deleted_at. */
export const syncPayloadSchema = z.record(z.string(), z.unknown());
export type SyncPayload = z.infer<typeof syncPayloadSchema>;

/**
 * One local change on the wire. `idempotencyKey` is generated once
 * when the change is recorded in the outbox and persisted there, so
 * a retried push reuses the exact same key and the server can
 * dedupe. It is an opaque dedupe token, not a record id: the
 * outbox triggers mint UUID-shaped keys whose version/variant
 * nibbles are random, so it is deliberately not `uuidSchema`
 * (record ids are client UUIDs and do use it).
 * `clientUpdatedAt` is the record's local `updated_at`;
 * conflict resolution is last-write-wins on server time, so this
 * is informational for ordering a single device's own changes.
 */
export const syncChangeSchema = z.object({
  table: syncTableSchema,
  recordId: uuidSchema,
  operation: syncOperationSchema,
  payload: syncPayloadSchema,
  idempotencyKey: z.string().min(1),
  clientUpdatedAt: z.iso.datetime(),
});
export type SyncChange = z.infer<typeof syncChangeSchema>;

export const SYNC_PUSH_BATCH_MAX = 500;

export const syncPushRequestSchema = z.object({
  changes: z.array(syncChangeSchema).min(1).max(SYNC_PUSH_BATCH_MAX),
});
export type SyncPushRequest = z.infer<typeof syncPushRequestSchema>;

/**
 * One change the server refused, named by its idempotency key so
 * partial acceptance is representable (server slice, #16; scope
 * confirmed on #18 in 7747999264). `LIMIT_EXCEEDED` is the typed
 * over-limit rejection from the entitlements guard, carrying the
 * limit it was charged to plus cap and current count; `VALIDATION`
 * is a payload the server will not persist (owner mismatch,
 * catalog/example content, record id mismatch). A rejected key is
 * not recorded server-side, so the client keeps the outbox row and
 * a later retry — after an upgrade, say — is judged afresh.
 */
export const syncRejectedChangeSchema = z.object({
  idempotencyKey: z.string().min(1),
  code: z.enum(['LIMIT_EXCEEDED', 'VALIDATION']),
  message: z.string().min(1),
  limit: limitSchema.optional(),
  cap: z.number().int().nonnegative().optional(),
  count: z.number().int().nonnegative().optional(),
});
export type SyncRejectedChange = z.infer<typeof syncRejectedChangeSchema>;

/**
 * Push result. `acceptedKeys` names exactly the changes the server
 * took (including ones it had already seen under the same
 * idempotency key); the client acks only those outbox rows.
 * `rejected` names the rest with a typed reason — never a
 * whole-batch error for one over-limit create. `cursor` is the
 * server's opaque position after this batch.
 */
export const syncPushResponseSchema = z.object({
  acceptedKeys: z.array(z.string().min(1)),
  rejected: z.array(syncRejectedChangeSchema).default([]),
  serverTime: z.iso.datetime(),
  cursor: z.string().min(1),
});
export type SyncPushResponse = z.infer<typeof syncPushResponseSchema>;

/**
 * One change coming back on pull. `serverUpdatedAt` is when the
 * server accepted the winning write and is authoritative for
 * last-write-wins; a `delete` operation is a tombstone whose
 * payload carries `deleted_at`.
 */
export const syncPullChangeSchema = syncChangeSchema.extend({
  serverUpdatedAt: z.iso.datetime(),
});
export type SyncPullChange = z.infer<typeof syncPullChangeSchema>;

/** Pull request: everything after `cursor`; null = from the start. */
export const syncPullRequestSchema = z.object({
  cursor: z.string().min(1).nullable(),
});
export type SyncPullRequest = z.infer<typeof syncPullRequestSchema>;

export const syncPullResponseSchema = z.object({
  changes: z.array(syncPullChangeSchema),
  serverTime: z.iso.datetime(),
  nextCursor: z.string().min(1),
});
export type SyncPullResponse = z.infer<typeof syncPullResponseSchema>;
