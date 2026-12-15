import {
  forgotPasswordRequestSchema,
  forgotPasswordResponseSchema,
  resetPasswordRequestSchema,
  type ForgotPasswordResponse,
} from '@avuny/workout-contracts';
import {
  forgotPassword as forgotPasswordRequest,
  resetPassword as resetPasswordRequest,
} from '../../../api/generated';
import type { MutatorOptions } from '../../../api/mutator';

const API_BASE_URL =
  (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env
    ?.EXPO_PUBLIC_API_URL ?? 'http://localhost:8787';

type CallResult<T> = { ok: true; data: T } | { ok: false; code: string; message: string };

/** Maps a generated Orval call ({data,status}) to the feature result type. */
async function callGenerated<T>(
  run: () => Promise<{ data: unknown; status: number }>,
  parse: (value: unknown) => T | null,
): Promise<CallResult<T>> {
  let response: { data: unknown; status: number };
  try {
    response = await run();
  } catch {
    return { ok: false, code: 'NETWORK', message: 'Could not reach the server. Check your connection and try again.' };
  }
  if (response.status < 200 || response.status >= 300) {
    const error = (response.data as { error?: { code?: string; message?: string } } | null)?.error;
    return { ok: false, code: error?.code ?? 'UNKNOWN', message: error?.message ?? 'Request failed. Try again.' };
  }
  const data = parse(response.data);
  if (data === null) {
    return { ok: false, code: 'UNKNOWN', message: 'Unexpected server response.' };
  }
  return { ok: true, data };
}

const opts = (fetchFn: typeof fetch, baseUrl: string): MutatorOptions =>
  ({ fetchFn, baseUrl }) as MutatorOptions;

export type ForgotPasswordResult = CallResult<ForgotPasswordResponse>;

/**
 * POST /auth/forgot-password via the generated client. The server answers
 * generically: an unknown identifier (or a refused resend) returns
 * `otp: null`, so the caller must not treat a null challenge as an error
 * or reveal whether the account exists.
 */
export async function requestPasswordReset(
  identifier: string,
  fetchFn: typeof fetch = fetch,
  baseUrl: string = API_BASE_URL,
): Promise<ForgotPasswordResult> {
  const parsed = forgotPasswordRequestSchema.safeParse({ identifier });
  if (!parsed.success) {
    return { ok: false, code: 'VALIDATION', message: 'Enter your email or username.' };
  }
  return callGenerated(
    () => forgotPasswordRequest(
      { identifier: parsed.data.identifier },
      opts(fetchFn, baseUrl) as RequestInit),
    (value) => {
      const result = forgotPasswordResponseSchema.safeParse(value);
      return result.success ? result.data : null;
    });
}

export type ResetPasswordResult = CallResult<{ ok: true }>;

/**
 * POST /auth/reset-password via the generated client. There is no reset
 * response schema in contracts yet (the server returns `{ ok: true }`), so
 * the shape is checked here rather than assumed.
 */
export async function resetPasswordWithCode(
  challengeId: string,
  code: string,
  password: string,
  fetchFn: typeof fetch = fetch,
  baseUrl: string = API_BASE_URL,
): Promise<ResetPasswordResult> {
  const parsed = resetPasswordRequestSchema.safeParse({ challengeId, code: code.trim(), password });
  if (!parsed.success) {
    return {
      ok: false,
      code: 'VALIDATION',
      message: parsed.error.issues[0]?.message ?? 'Enter the 6-digit code and a new password.',
    };
  }
  return callGenerated(
    () => resetPasswordRequest(parsed.data, opts(fetchFn, baseUrl) as RequestInit),
    (value) =>
      value !== null && typeof value === 'object' && (value as { ok?: unknown }).ok === true
        ? { ok: true as const }
        : null);
}
