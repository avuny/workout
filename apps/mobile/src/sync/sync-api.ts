import {
  syncPullResponseSchema,
  syncPushResponseSchema,
  type SyncPullRequest,
  type SyncPullResponse,
  type SyncPushRequest,
  type SyncPushResponse,
} from '@avuny/workout-contracts';
import { syncPull, syncPush } from '../api/generated';
import type { MutatorOptions } from '../api/mutator';
import type { SyncTransport } from './engine';

/**
 * Production sync transport (Slice 8, #16 transport swap): the
 * engine's injected `SyncTransport` bound to the Orval generated
 * client — one mutator, one base URL, no hand-rolled fetch
 * (owner correction 7745095255). This is the only file in the sync
 * module that imports the generated client, mirroring the
 * `<feature>-api.ts` boundary in apps/mobile/AGENTS.md.
 *
 * The session token is read fresh per call (it rotates), and a 401
 * goes through the mutator's single-flight `onUnauthorized`
 * refresh + retry-original-once, with the caller owning
 * refresh+persist via `refreshToken`. Responses are validated
 * against the contracts schemas before the engine sees them; a
 * non-200 (or a malformed 200) throws, so the engine's
 * backoff/attempt recording applies and nothing is acked or
 * cursor-advanced on a response we did not understand.
 */
export class SyncTransportError extends Error {
  readonly status: number | null;

  constructor(message: string, status: number | null = null) {
    super(message);
    this.name = 'SyncTransportError';
    this.status = status;
  }
}

export interface SyncTransportDeps {
  /** Current session token; null = signed out (sync must not send). */
  getToken: () => Promise<string | null>;
  /**
   * Refresh+persist after a 401 on `staleToken`, returning the
   * fresh token or null to give up (mutator then returns the
   * original 401, which this adapter throws). Omit to disable
   * refresh-retry.
   */
  refreshToken?: (staleToken: string) => Promise<string | null>;
  fetchFn?: typeof fetch;
  baseUrl?: string;
}

interface ResponseSchema<T> {
  safeParse(data: unknown): { success: true; data: T } | { success: false };
}

function serverErrorCode(data: unknown): string | null {
  if (typeof data !== 'object' || data === null) return null;
  const error = (data as { error?: unknown }).error;
  if (typeof error !== 'object' || error === null) return null;
  const code = (error as { code?: unknown }).code;
  return typeof code === 'string' && code.length > 0 ? code : null;
}

async function call<T>(
  deps: SyncTransportDeps,
  label: 'push' | 'pull',
  send: (options: MutatorOptions) => Promise<{ data: unknown; status: number }>,
  schema: ResponseSchema<T>,
): Promise<T> {
  const token = await deps.getToken();
  if (!token) {
    // Guests/signed-out devices never send; the runner skips
    // before the engine, this is the belt to that braces.
    throw new SyncTransportError(`sync ${label}: no session token`);
  }
  const response = await send({
    token,
    fetchFn: deps.fetchFn,
    baseUrl: deps.baseUrl,
    onUnauthorized: deps.refreshToken
      ? () => deps.refreshToken!(token)
      : undefined,
  });
  if (response.status !== 200) {
    const code = serverErrorCode(response.data);
    throw new SyncTransportError(
      `sync ${label} failed (${response.status}${code ? ` ${code}` : ''})`,
      response.status,
    );
  }
  const parsed = schema.safeParse(response.data);
  if (!parsed.success) {
    throw new SyncTransportError(
      `sync ${label} response did not match the contract`,
      response.status,
    );
  }
  return parsed.data;
}

export function createSyncTransport(deps: SyncTransportDeps): SyncTransport {
  return {
    push(request: SyncPushRequest): Promise<SyncPushResponse> {
      return call(
        deps,
        'push',
        (options) => syncPush(request, options as RequestInit),
        syncPushResponseSchema,
      );
    },
    pull(request: SyncPullRequest): Promise<SyncPullResponse> {
      return call(
        deps,
        'pull',
        (options) => syncPull(request, options as RequestInit),
        syncPullResponseSchema,
      );
    },
  };
}
