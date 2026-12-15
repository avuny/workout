import { createGuestClaimService, InMemoryGuestClaimRepository, type GuestClaimRepository } from './claim';
import {
  createLinkingService,
  type LinkingService,
  type ProviderAccountResolution,
  type ProviderVerifier,
  type VerifiedProviderIdentity,
} from './linking';
import {
  forgotPasswordRequestSchema,
  registerRequestSchema,
  resetPasswordRequestSchema,
  signInRequestSchema,
  verifyEmailOtpRequestSchema,
  type CurrentUserResponse,
  type ForgotPasswordResponse,
  type GuestClaimResponse,
  type IdentityProvider,
  type LinkedIdentitiesResponse,
  type OtpChallenge,
  type Permission,
  type RefreshResponse,
  type RegisterResponse,
  type ResendEmailOtpResponse,
  type SignInResponse,
  type VerifyEmailOtpResponse,
} from '@avuny/workout-contracts';
import {
  DUMMY_PASSWORD_HASH,
  hashPassword,
  sha256Hex,
  timingSafeEqualHex,
  verifyPassword,
} from '@avuny/workout-utils';
import {
  DuplicateEmailError,
  DuplicateUsernameError,
  type AuthRepository,
  type OtpPurpose,
  type StoredUser,
} from './repository';

export { hashPassword, verifyPassword, sha256Hex } from '@avuny/workout-utils';

/**
 * OTP mailer port. Returns true only when a provider actually accepted the
 * message. The dev stub returns false so the API/UI never claim an email
 * was sent when none was (Codex B5). Never log the code.
 */
export interface OtpMailer {
  sendOtpEmail(email: string, code: string, purpose: OtpPurpose): Promise<boolean>;
}

export type AuthErrorCode =
  | 'VALIDATION' | 'EMAIL_ALREADY_REGISTERED' | 'USERNAME_ALREADY_TAKEN'
  | 'INVALID_CREDENTIALS' | 'RATE_LIMITED' | 'UNAUTHORIZED'
  | 'OTP_INVALID' | 'OTP_EXPIRED' | 'OTP_ATTEMPTS_EXCEEDED'
  | 'OTP_RESEND_TOO_SOON' | 'OTP_RATE_LIMITED';

export class AuthServiceError extends Error {
  constructor(
    readonly code: AuthErrorCode,
    readonly status: 400 | 401 | 409 | 429,
    message: string,
  ) { super(message); this.name = 'AuthServiceError'; }
}

const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
// Books OTP defaults: 6 digits, 10-minute TTL, 60s resend cooldown,
// 5 attempts, 5 sends/hour per identifier+purpose.
export const OTP_TTL_MS = 10 * 60 * 1000;
export const OTP_RESEND_COOLDOWN_MS = 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_MAX_SENDS_PER_HOUR = 5;

/** Books otp.crypto adapted to WebCrypto: HMAC-SHA256(challengeId:code) keyed by OTP secret. */
export function generateOtpCode(): string {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return String(100000 + ((buf[0] ?? 0) % 900000));
}

export async function hashOtpCode(secret: string, challengeId: string, code: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${challengeId}:${code}`));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Rate-limit port: in-memory default; bind a shared TTL store in production. */
export interface SignInRateLimiter {
  isLimited(key: string, now: Date): boolean;
  recordFailure(key: string, now: Date): void;
  recordSuccess(key: string): void;
}

export class InMemorySignInRateLimiter implements SignInRateLimiter {
  private readonly failures = new Map<string, number[]>();
  constructor(
    private readonly maxFailures = 5,
    private readonly windowMs = 15 * 60 * 1000,
    private readonly maxKeys = 10000,
  ) {}
  /** Prunes every stale key (bounded memory under random-identifier traffic). */
  private prune(now: Date): void {
    for (const [key, list] of this.failures) {
      const recent = list.filter((t) => now.getTime() - t < this.windowMs);
      if (recent.length === 0) this.failures.delete(key);
      else this.failures.set(key, recent);
    }
    while (this.failures.size > this.maxKeys) {
      const oldest = this.failures.keys().next().value;
      if (oldest === undefined) break;
      this.failures.delete(oldest);
    }
  }
  private recent(key: string, now: Date): number[] {
    this.prune(now);
    return this.failures.get(key) ?? [];
  }
  isLimited(key: string, now: Date): boolean { return this.recent(key, now).length >= this.maxFailures; }
  recordFailure(key: string, now: Date): void {
    const list = this.recent(key, now);
    list.push(now.getTime());
    this.failures.set(key, list);
    this.prune(now);
  }
  recordSuccess(key: string): void { this.failures.delete(key); }
}

export interface AuthenticatedSession {
  user: CurrentUserResponse['user'];
  session: CurrentUserResponse['session'];
  permissions: Permission[];
}

export interface AuthService {
  register(input: unknown): Promise<RegisterResponse>;
  signIn(input: unknown): Promise<SignInResponse>;
  signOut(token: string): Promise<void>;
  refresh(token: string): Promise<RefreshResponse>;
  authenticate(token: string): Promise<AuthenticatedSession | null>;
  verifyEmailOtp(token: string, input: unknown): Promise<VerifyEmailOtpResponse>;
  resendEmailOtp(token: string): Promise<ResendEmailOtpResponse>;
  forgotPassword(input: unknown): Promise<ForgotPasswordResponse>;
  resetPassword(input: unknown): Promise<{ ok: true }>;
  /** Guest-to-account claim (#7): records ownership of the guest's client UUIDs. */
  claimGuestData(userId: string, input: unknown): Promise<GuestClaimResponse>;
  /** Account linking (#6): list/link/unlink provider identities, session-scoped. */
  listIdentities(token: string): Promise<LinkedIdentitiesResponse>;
  linkIdentity(token: string, input: unknown): Promise<LinkedIdentitiesResponse>;
  unlinkIdentity(token: string, input: unknown): Promise<LinkedIdentitiesResponse>;
  /** Resolution rule for #4 social sign-in; see linking.ts. */
  resolveProviderAccount(
    provider: IdentityProvider,
    verified: VerifiedProviderIdentity,
  ): Promise<ProviderAccountResolution>;
}

function publicUser(user: StoredUser) {
  return {
    id: user.id, email: user.email, username: user.username,
    emailVerified: user.emailVerifiedAt !== null,
  };
}

export function createAuthService(deps: {
  repository: AuthRepository;
  mailer: OtpMailer;
  /** HMAC key for OTP hashes. Dev default only; production fails closed in deps. */
  otpSecret?: string;
  rateLimiter?: SignInRateLimiter;
  claimRepository?: GuestClaimRepository;
  /** Provider token verifier (#6); fail-closed default until #4 config. */
  providerVerifier?: ProviderVerifier;
  now?: () => Date;
}): AuthService {
  const now = deps.now ?? (() => new Date());
  const rateLimiter = deps.rateLimiter ?? new InMemorySignInRateLimiter();
  const otpSecret = deps.otpSecret ?? 'dev-only-otp-secret';
  const guestClaims = createGuestClaimService({
    repository: deps.claimRepository ?? new InMemoryGuestClaimRepository(),
    now: deps.now,
  });
  const linking: LinkingService = createLinkingService({
    repository: deps.repository,
    verifier: deps.providerVerifier,
    rateLimiter,
    now: deps.now,
  });

  async function issueSession(user: StoredUser, at: Date) {
    const token = `${crypto.randomUUID()}.${crypto.randomUUID()}`;
    const expiresAt = new Date(at.getTime() + SESSION_TTL_MS);
    await deps.repository.createSession({
      id: crypto.randomUUID(), userId: user.id, tokenHash: await sha256Hex(token),
      expiresAt, createdAt: at, revokedAt: null,
    });
    return { token, expiresAt: expiresAt.toISOString() };
  }

  /** Books issueOtp: cooldown + hourly cap, close pending, store HMAC only. */
  async function issueOtp(user: StoredUser, purpose: OtpPurpose, at: Date)
    : Promise<{ challenge: OtpChallenge; sent: boolean }> {
    const recent = await deps.repository.mostRecentOtp(user.email, purpose);
    if (recent && at.getTime() - recent.createdAt.getTime() < OTP_RESEND_COOLDOWN_MS) {
      throw new AuthServiceError('OTP_RESEND_TOO_SOON', 429, 'Please wait before requesting a new code.');
    }
    const sends = await deps.repository.countOtpsSince(
      user.email, purpose, new Date(at.getTime() - 60 * 60 * 1000));
    if (sends >= OTP_MAX_SENDS_PER_HOUR) {
      throw new AuthServiceError('OTP_RATE_LIMITED', 429, 'Too many codes requested. Try again later.');
    }
    const challengeId = crypto.randomUUID();
    const code = generateOtpCode();
    const expiresAt = new Date(at.getTime() + OTP_TTL_MS);
    await deps.repository.createOtp({
      id: challengeId, purpose, identifier: user.email, userId: user.id,
      otpHash: await hashOtpCode(otpSecret, challengeId, code),
      attempts: 0, expiresAt, verifiedAt: null, consumedAt: null, createdAt: at,
    });
    const sent = await deps.mailer.sendOtpEmail(user.email, code, purpose).catch(() => false);
    return {
      challenge: {
        challengeId, expiresAt: expiresAt.toISOString(),
        resendAvailableAt: new Date(at.getTime() + OTP_RESEND_COOLDOWN_MS).toISOString(),
      },
      sent,
    };
  }

  /** Books verifyOtp: consumed/expired/attempts checks, constant-time hash compare. */
  async function verifyOtp(challengeId: string, code: string, purpose: OtpPurpose) {
    const at = now();
    const row = await deps.repository.findOtpById(challengeId);
    if (!row || row.purpose !== purpose) {
      throw new AuthServiceError('OTP_INVALID', 400, 'The code is incorrect.');
    }
    if (row.consumedAt || row.expiresAt.getTime() <= at.getTime()) {
      throw new AuthServiceError('OTP_EXPIRED', 400, 'This code has expired. Request a new one.');
    }
    const attempts = await deps.repository.incrementOtpAttempts(row.id);
    if (attempts > OTP_MAX_ATTEMPTS) {
      // CAS close: if a concurrent verify already consumed the code, this
      // challenge is spent either way — report expiry, not attempts.
      const closed = await deps.repository.consumeOtp(row.id, at, false);
      if (!closed) {
        throw new AuthServiceError('OTP_EXPIRED', 400, 'This code has expired. Request a new one.');
      }
      throw new AuthServiceError('OTP_ATTEMPTS_EXCEEDED', 429, 'Too many incorrect attempts.');
    }
    const candidate = await hashOtpCode(otpSecret, row.id, code);
    if (!timingSafeEqualHex(candidate, row.otpHash)) {
      throw new AuthServiceError('OTP_INVALID', 400, 'The code is incorrect.');
    }
    // Compare-and-set consume: exactly one concurrent verify of a valid
    // code wins; the loser sees the code as already used.
    const consumed = await deps.repository.consumeOtp(row.id, at, true);
    if (!consumed) {
      throw new AuthServiceError('OTP_EXPIRED', 400, 'This code has expired. Request a new one.');
    }
    return row;
  }

  async function requireUser(token: string): Promise<StoredUser> {
    const session = await service.authenticate(token);
    if (!session) throw new AuthServiceError('UNAUTHORIZED', 401, 'Sign in to continue.');
    const user = await deps.repository.findById(session.user.id);
    if (!user) throw new AuthServiceError('UNAUTHORIZED', 401, 'Sign in to continue.');
    return user;
  }

  const service: AuthService = {
    async register(input) {
      const parsed = registerRequestSchema.safeParse(input);
      if (!parsed.success) throw new AuthServiceError('VALIDATION', 400, 'Invalid email, username or password.');
      const { email, username, password } = parsed.data;
      if (await deps.repository.findByEmail(email)) {
        throw new AuthServiceError('EMAIL_ALREADY_REGISTERED', 409, 'An account with this email already exists.');
      }
      if (await deps.repository.findByUsername(username)) {
        throw new AuthServiceError('USERNAME_ALREADY_TAKEN', 409, 'That username is already taken.');
      }
      const at = now();
      const user: StoredUser = {
        id: crypto.randomUUID(), email, username,
        passwordHash: await hashPassword(password),
        emailVerifiedAt: null, createdAt: at, updatedAt: at,
      };
      try {
        await deps.repository.create(user);
      } catch (error) {
        if (error instanceof DuplicateEmailError) {
          throw new AuthServiceError('EMAIL_ALREADY_REGISTERED', 409, 'An account with this email already exists.');
        }
        if (error instanceof DuplicateUsernameError) {
          throw new AuthServiceError('USERNAME_ALREADY_TAKEN', 409, 'That username is already taken.');
        }
        throw error;
      }
      const session = await issueSession(user, at);
      const { challenge, sent } = await issueOtp(user, 'EMAIL_VERIFICATION', at);
      return {
        user: publicUser(user), session,
        verificationEmailSent: sent, otp: challenge, canUseAppLocally: true,
      };
    },

    async signIn(input) {
      const parsed = signInRequestSchema.safeParse(input);
      if (!parsed.success) throw new AuthServiceError('VALIDATION', 400, 'Invalid sign-in request.');
      const { identifier, password } = parsed.data;
      const at = now();
      if (rateLimiter.isLimited(identifier, at)) {
        throw new AuthServiceError('RATE_LIMITED', 429, 'Too many attempts. Try again later.');
      }
      const user = identifier.includes('@')
        ? await deps.repository.findByEmail(identifier)
        : await deps.repository.findByUsername(identifier);
      const passwordOk = await verifyPassword(password, user?.passwordHash ?? DUMMY_PASSWORD_HASH);
      if (!user || !passwordOk) {
        rateLimiter.recordFailure(identifier, at);
        throw new AuthServiceError('INVALID_CREDENTIALS', 401, 'Email, username or password is incorrect.');
      }
      rateLimiter.recordSuccess(identifier);
      return { user: publicUser(user), session: await issueSession(user, at) };
    },

    async refresh(token) {
      const at = now();
      const existing = token
        ? await deps.repository.findSessionByTokenHash(await sha256Hex(token)) : null;
      if (!existing || existing.revokedAt || existing.expiresAt.getTime() <= at.getTime()) {
        throw new AuthServiceError('UNAUTHORIZED', 401, 'Sign in to continue.');
      }
      const user = await deps.repository.findById(existing.userId);
      if (!user) throw new AuthServiceError('UNAUTHORIZED', 401, 'Sign in to continue.');
      // Compare-and-set: revoke first and honour the result. Two concurrent
      // refreshes of one token both pass the checks above; only the one whose
      // revoke actually transitions the row may issue a new session. The
      // loser gets 401 instead of a second live session (token-reuse race).
      const revoked = await deps.repository.revokeSessionByTokenHash(await sha256Hex(token), at);
      if (!revoked) throw new AuthServiceError('UNAUTHORIZED', 401, 'Sign in to continue.');
      const session = await issueSession(user, at);
      return { user: publicUser(user), session };
    },

    async signOut(token) {
      if (token) await deps.repository.revokeSessionByTokenHash(await sha256Hex(token), now());
    },

    async authenticate(token) {
      if (!token) return null;
      const session = await deps.repository.findSessionByTokenHash(await sha256Hex(token));
      if (!session || session.revokedAt || session.expiresAt.getTime() <= now().getTime()) return null;
      const user = await deps.repository.findById(session.userId);
      if (!user) return null;
      return {
        user: publicUser(user),
        session: { expiresAt: session.expiresAt.toISOString() },
        permissions: ['auth:session:read'],
      };
    },

    async verifyEmailOtp(token, input) {
      const parsed = verifyEmailOtpRequestSchema.safeParse(input);
      if (!parsed.success) throw new AuthServiceError('VALIDATION', 400, 'Enter the 6-digit code.');
      const user = await requireUser(token);
      const row = await verifyOtp(parsed.data.challengeId, parsed.data.code, 'EMAIL_VERIFICATION');
      if (row.userId !== user.id) throw new AuthServiceError('OTP_INVALID', 400, 'The code is incorrect.');
      await deps.repository.markEmailVerified(user.id, now());
      const updated = await deps.repository.findById(user.id);
      return { user: publicUser(updated ?? user) };
    },

    async resendEmailOtp(token) {
      const user = await requireUser(token);
      const { challenge, sent } = await issueOtp(user, 'EMAIL_VERIFICATION', now());
      return { verificationEmailSent: sent, otp: challenge };
    },

    async forgotPassword(input) {
      const parsed = forgotPasswordRequestSchema.safeParse(input);
      if (!parsed.success) throw new AuthServiceError('VALIDATION', 400, 'Invalid request.');
      const { identifier } = parsed.data;
      const user = identifier.includes('@')
        ? await deps.repository.findByEmail(identifier)
        : await deps.repository.findByUsername(identifier);
      // Generic response either way; unknown identifiers get no challenge.
      if (!user) return { otp: null, verificationEmailSent: false };
      try {
        const { challenge, sent } = await issueOtp(user, 'PASSWORD_RESET', now());
        return { otp: challenge, verificationEmailSent: sent };
      } catch (error) {
        if (error instanceof AuthServiceError) return { otp: null, verificationEmailSent: false };
        throw error;
      }
    },

    async resetPassword(input) {
      const parsed = resetPasswordRequestSchema.safeParse(input);
      if (!parsed.success) throw new AuthServiceError('VALIDATION', 400, 'Invalid reset request.');
      const row = await verifyOtp(parsed.data.challengeId, parsed.data.code, 'PASSWORD_RESET');
      const at = now();
      await deps.repository.updatePassword(row.userId, await hashPassword(parsed.data.password), at);
      // Reset signs out other sessions (spec P1-S2-T3).
      await deps.repository.revokeAllSessions(row.userId, at);
      return { ok: true };
    },

    /** Guest-to-account claim (#7): ownership of the guest's client UUIDs. */
    claimGuestData(userId, input) {
      return guestClaims.claim(userId, input);
    },

    async listIdentities(token) {
      return linking.listIdentities(await requireUser(token));
    },

    async linkIdentity(token, input) {
      return linking.linkIdentity(await requireUser(token), input);
    },

    async unlinkIdentity(token, input) {
      return linking.unlinkIdentity(await requireUser(token), input);
    },

    resolveProviderAccount(provider, verified) {
      return linking.resolveProviderAccount(provider, verified);
    },
  };
  return service;
}
