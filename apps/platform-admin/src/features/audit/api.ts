import type { AdminAuditResponse } from '@avuny/workout-contracts';

/**
 * Audit panel port (#27). Read-only: the server writes the trail as a side
 * effect of each successful admin mutation, so the panel never posts.
 */
export interface AuditAdminApi {
  list(): Promise<AdminAuditResponse>;
}

/** Error carrying the contracts/server code so the screen can name a 403. */
export class AuditAdminError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status?: number,
  ) {
    super(message);
  }
}
