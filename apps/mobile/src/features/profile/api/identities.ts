import {
  linkedIdentitiesResponseSchema,
  type IdentityProvider,
  type LinkedIdentitiesResponse,
} from '@avuny/workout-contracts';
import {
  linkIdentity as linkIdentityRequest,
  listLinkedIdentities as listLinkedIdentitiesRequest,
  unlinkIdentity as unlinkIdentityRequest,
} from '../../../api/generated';
import type { MutatorOptions } from '../../../api/mutator';

const API_BASE_URL =
  (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env
    ?.EXPO_PUBLIC_API_URL ?? 'http://localhost:8787';

export type IdentitiesResult =
  | { ok: true; data: LinkedIdentitiesResponse }
  | { ok: false; code: string; message: string };

/** Maps a generated Orval call ({data,status}) to the feature result type. */
async function callGenerated(
  run: () => Promise<{ data: unknown; status: number }>,
): Promise<IdentitiesResult> {
  let response: { data: unknown; status: number };
  try {
    response = await run();
  } catch {
    return {
      ok: false, code: 'NETWORK',
      message: 'Could not reach the server. Check your connection and try again.',
    };
  }
  if (response.status < 200 || response.status >= 300) {
    const error = (response.data as { error?: { code?: string; message?: string } } | null)?.error;
    return {
      ok: false, code: error?.code ?? 'UNKNOWN',
      message: error?.message ?? 'Request failed. Try again.',
    };
  }
  const parsed = linkedIdentitiesResponseSchema.safeParse(response.data);
  if (!parsed.success) {
    return { ok: false, code: 'UNKNOWN', message: 'Unexpected server response.' };
  }
  return { ok: true, data: parsed.data };
}

const opts = (token: string, fetchFn: typeof fetch, baseUrl: string): MutatorOptions =>
  ({ fetchFn, baseUrl, token }) as MutatorOptions;

/** GET /auth/identities via the generated client (#6). */
export async function fetchLinkedIdentities(
  token: string,
  fetchFn: typeof fetch = fetch,
  baseUrl: string = API_BASE_URL,
): Promise<IdentitiesResult> {
  return callGenerated(() => listLinkedIdentitiesRequest(opts(token, fetchFn, baseUrl)));
}

/**
 * POST /auth/identities/link. The provider token comes from the
 * provider sign-in flow (#4); the server verifies it and fails closed
 * with PROVIDER_NOT_CONFIGURED until provider config exists.
 */
export async function linkProviderIdentity(
  token: string,
  provider: IdentityProvider,
  providerToken: string,
  fetchFn: typeof fetch = fetch,
  baseUrl: string = API_BASE_URL,
): Promise<IdentitiesResult> {
  return callGenerated(
    () => linkIdentityRequest({ provider, providerToken }, opts(token, fetchFn, baseUrl)));
}

/** POST /auth/identities/unlink. The server refuses the last method. */
export async function unlinkProviderIdentity(
  token: string,
  provider: IdentityProvider,
  fetchFn: typeof fetch = fetch,
  baseUrl: string = API_BASE_URL,
): Promise<IdentitiesResult> {
  return callGenerated(
    () => unlinkIdentityRequest({ provider }, opts(token, fetchFn, baseUrl)));
}
