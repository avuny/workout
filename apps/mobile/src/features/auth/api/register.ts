import {
  registerRequestSchema,
  registerResponseSchema,
  resendEmailOtpResponseSchema,
  verifyEmailOtpResponseSchema,
  type RegisterResponse,
  type ResendEmailOtpResponse,
  type VerifyEmailOtpResponse,
} from '@avuny/workout-contracts';
import {
  register as registerRequest,
  resendEmailOtp as resendEmailOtpRequest,
  verifyEmailOtp as verifyEmailOtpRequest,
} from '../../../api/generated';
import type { MutatorOptions } from '../../../api/mutator';

export type RegisterResult =
  | { ok: true; data: RegisterResponse }
  | { ok: false; code: string; message: string };

const API_BASE_URL =
  (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env
    ?.EXPO_PUBLIC_API_URL ?? 'http://localhost:8787';

export function validateRegistration(email: string, username: string, password: string): string | null {
  const parsed = registerRequestSchema.safeParse({ email, username, password });
  if (parsed.success) return null;
  return parsed.error.issues[0]?.message ?? 'Check the email, username and password and try again.';
}

type CallResult<T> = { ok: true; data: T } | { ok: false; code: string; message: string };

/** Maps a generated Orval call ({data,status}) to the feature result type. */
async function callGenerated<T>(
  run: () => Promise<{ data: unknown; status: number }>,
  schema: { safeParse: (v: unknown) => { success: boolean; data?: T } },
): Promise<CallResult<T>> {
  let response: { data: unknown; status: number };
  try {
    response = await run();
  } catch {
    return { ok: false, code: 'NETWORK', message: 'Could not reach the server. You can keep using the app locally and retry later.' };
  }
  if (response.status < 200 || response.status >= 300) {
    const error = (response.data as { error?: { code?: string; message?: string } } | null)?.error;
    return { ok: false, code: error?.code ?? 'UNKNOWN', message: error?.message ?? 'Request failed. Try again.' };
  }
  const parsed = schema.safeParse(response.data);
  if (!parsed.success || parsed.data === undefined) {
    return { ok: false, code: 'UNKNOWN', message: 'Unexpected server response.' };
  }
  return { ok: true, data: parsed.data };
}

const opts = (fetchFn: typeof fetch, baseUrl: string, token?: string): MutatorOptions =>
  ({ fetchFn, baseUrl, token }) as MutatorOptions;

export async function registerWithEmail(
  email: string,
  username: string,
  password: string,
  fetchFn: typeof fetch = fetch,
  baseUrl: string = API_BASE_URL,
): Promise<RegisterResult> {
  const validationError = validateRegistration(email, username, password);
  if (validationError) return { ok: false, code: 'VALIDATION', message: validationError };
  return callGenerated(
    () => registerRequest(
      { email: email.trim().toLowerCase(), username: username.trim().toLowerCase(), password },
      opts(fetchFn, baseUrl) as RequestInit),
    registerResponseSchema);
}

export type VerifyOtpResult =
  | { ok: true; data: VerifyEmailOtpResponse }
  | { ok: false; code: string; message: string };

export async function verifyEmailOtp(
  token: string, challengeId: string, code: string,
  fetchFn: typeof fetch = fetch, baseUrl: string = API_BASE_URL,
): Promise<VerifyOtpResult> {
  return callGenerated(
    () => verifyEmailOtpRequest({ challengeId, code }, opts(fetchFn, baseUrl, token) as RequestInit),
    verifyEmailOtpResponseSchema);
}

export type ResendOtpResult =
  | { ok: true; data: ResendEmailOtpResponse }
  | { ok: false; code: string; message: string };

export async function resendEmailOtp(
  token: string, fetchFn: typeof fetch = fetch, baseUrl: string = API_BASE_URL,
): Promise<ResendOtpResult> {
  return callGenerated(
    () => resendEmailOtpRequest(opts(fetchFn, baseUrl, token) as RequestInit),
    resendEmailOtpResponseSchema);
}
