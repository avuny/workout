import type {
  AdminOverridesResponse,
  CreateOverrideRequest,
  EntitlementOverride,
  Entitlements,
  UpdateOverrideRequest,
} from '@avuny/workout-contracts';

/**
 * Everything the per-user overrides admin screen needs (#15 slice 4). The
 * HTTP adapter in `src/api/admin-client.ts` implements this against
 * apps/platform-server; `remove` revokes (the grant stops applying, the
 * tombstone stays), and `preview` is the effective entitlements the user
 * resolves to, so the screen never re-derives resolution itself.
 */
export interface OverridesAdminApi {
  list(userId?: string): Promise<AdminOverridesResponse>;
  create(input: CreateOverrideRequest): Promise<EntitlementOverride>;
  update(id: string, input: UpdateOverrideRequest): Promise<EntitlementOverride>;
  remove(id: string): Promise<EntitlementOverride>;
  preview(userId: string): Promise<Entitlements>;
}

/** Error carrying a contracts error code plus a message already fit to show. */
export class OverridesAdminError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}
