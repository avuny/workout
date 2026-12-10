import {
  registerRequestSchema,
  registerResponseSchema,
  type RegisterResponse,
} from '@avuny/workout-contracts';

export type RegisterResult =
  | { ok: true; data: RegisterResponse }
  | { ok: false; code: string; message: string };

const API_BASE_URL =
  (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env
    ?.EXPO_PUBLIC_API_URL ?? 'http://localhost:8787';

/** Client-side validation uses the same contracts schema as the server. */
export function validateRegistration(email: string, password: string): string | null {
  const parsed = registerRequestSchema.safeParse({ email, password });
  if (parsed.success) return null;
  return parsed.error.issues[0]?.message ?? 'Check the email and password and try again.';
}

export async function registerWithEmail(
  email: string,
  password: string,
  fetchFn: typeof fetch = fetch,
  baseUrl: string = API_BASE_URL,
): Promise<RegisterResult> {
  const validationError = validateRegistration(email, password);
  if (validationError) return { ok: false, code: 'VALIDATION', message: validationError };

  let response: Response;
  try {
    response = await fetchFn(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
    });
  } catch {
    return {
      ok: false,
      code: 'NETWORK',
      message: 'Could not reach the server. You can keep using the app locally and retry later.',
    };
  }

  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error = (body as { error?: { code?: string; message?: string } } | null)?.error;
    return {
      ok: false,
      code: error?.code ?? 'UNKNOWN',
      message: error?.message ?? 'Registration failed. Try again.',
    };
  }
  const parsed = registerResponseSchema.safeParse(body);
  if (!parsed.success) {
    return { ok: false, code: 'UNKNOWN', message: 'Unexpected server response.' };
  }
  return { ok: true, data: parsed.data };
}
