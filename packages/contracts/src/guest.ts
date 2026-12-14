import { z } from 'zod';

/**
 * Guest data claimed on sign-up (#7). A guest owns rows locally under client
 * UUIDs; claiming records that ownership server-side without re-keying, so the
 * mobile cache keeps its ids and later sync uploads are idempotent.
 */
export const guestEntityTypeSchema = z.enum(['exercise', 'workout', 'workout_template', 'measurement']);
export type GuestEntityType = z.infer<typeof guestEntityTypeSchema>;

export const guestClaimEntrySchema = z.object({
  type: guestEntityTypeSchema,
  /** The guest's client UUID, kept as-is. */
  clientId: z.uuid(),
  /** The row's last local write; decides the winner when both sides hold it. */
  updatedAt: z.iso.datetime(),
});
export type GuestClaimEntry = z.infer<typeof guestClaimEntrySchema>;

export const guestClaimRequestSchema = z.object({
  entities: z.array(guestClaimEntrySchema).min(1).max(500),
});
export type GuestClaimRequest = z.infer<typeof guestClaimRequestSchema>;

/**
 * claimed: ownership recorded now.
 * already-claimed: same account, same timestamp - the idempotent repeat.
 * kept-remote: the recorded copy is newer, so the client keeps its local row as history.
 * conflict: another account already owns this client UUID. Reported per entry so
 * one shared-device row cannot fail or starve the rest of the batch.
 */
export const guestClaimStatusSchema = z.enum(['claimed', 'already-claimed', 'kept-remote', 'conflict']);
export type GuestClaimStatus = z.infer<typeof guestClaimStatusSchema>;

export const guestClaimResultSchema = z.object({
  type: guestEntityTypeSchema,
  clientId: z.uuid(),
  status: guestClaimStatusSchema,
});
export type GuestClaimResult = z.infer<typeof guestClaimResultSchema>;

export const guestClaimResponseSchema = z.object({ results: z.array(guestClaimResultSchema) });
export type GuestClaimResponse = z.infer<typeof guestClaimResponseSchema>;
