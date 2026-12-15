import type {
  AdminPlansResponse,
  CreatePlanRequest,
  Plan,
  UpdatePlanRequest,
} from '@avuny/workout-contracts';

/**
 * Everything the plans/limits admin screen needs. The HTTP adapter in
 * `src/api/admin-client.ts` implements this against apps/platform-server;
 * plan writes bump the config version, and enforcement gates on the
 * features/limits here, never on the plan slug.
 */
export interface PlansAdminApi {
  list(): Promise<AdminPlansResponse>;
  create(input: CreatePlanRequest): Promise<Plan>;
  update(id: string, input: UpdatePlanRequest): Promise<Plan>;
  remove(id: string): Promise<Plan>;
}

/** Error carrying a contracts error code plus a message already fit to show. */
export class PlansAdminError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}
