import {
  registerRequestSchema,
  signInRequestSchema,
  type RegisterRequest,
  type CurrentUserResponse,
  type Permission,
  type RegisterResponse,
  type SignInResponse,
} from '@avuny/workout-contracts';
import {
  DuplicateEmailError,
  type AuthRepository,
  type StoredUser,
} from './repository';

/**
 * Verification mailer port. No email provider is configured yet, so the
 * composition root binds a clearly-marked stub; a real provider implements
 * this interface without touching the service. Never log the token.
 */
export interface VerificationMailer {
  sendVerificationEmail(email: string, token: string): Promise<void>;
}

export class AuthServiceError extends Error {
  constructor(
    readonly code: 'VALIDATION' | 'EMAIL_ALREADY_REGISTERED' | 'INVALID_CREDENTIALS' | 'RATE_LIMITED',
    readonly status: 400 | 401 | 409 | 429,
    message: string,
  ) {
    super(message);
    this.name = 'AuthServiceError';
  }
}

const PBKDF2_ITERATIONS = 600_000;
const VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000;

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

/** PBKDF2-HMAC-SHA256 via WebCrypto (Workers-compatible). Format: pbkdf2$iter$salt$hash */
export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: PBKDF2_ITERATIONS },
    key,
    256,
  );
  return `pbkdf2$${PBKDF2_ITERATIONS}$${toBase64(salt)}$${toBase64(new Uint8Array(bits))}`;
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Rate-limit port: in-memory default; bind a shared store in production. */
export interface SignInRateLimiter {
  isLimited(key: string, now: Date): boolean;
  recordFailure(key: string, now: Date): void;
  recordSuccess(key: string): void;
}

export class InMemorySignInRateLimiter implements SignInRateLimiter {
  private readonly failures = new Map<string, number[]>();
  constructor(private readonly maxFailures = 5, private readonly windowMs = 15 * 60 * 1000) {}
  private recent(key: string, now: Date): number[] {
    const list = (this.failures.get(key) ?? []).filter((t) => now.getTime() - t < this.windowMs);
    this.failures.set(key, list);
    return list;
  }
  isLimited(key: string, now: Date): boolean { return this.recent(key, now).length >= this.maxFailures; }
  recordFailure(key: string, now: Date): void { this.recent(key, now).push(now.getTime()); }
  recordSuccess(key: string): void { this.failures.delete(key); }
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, iter, saltB64, hashB64] = stored.split('$');
  if (scheme !== 'pbkdf2' || !iter || !saltB64 || !hashB64) return false;
  const salt = Uint8Array.from(atob(saltB64), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: Number(iter) }, key, 256);
  const actual = toBase64(new Uint8Array(bits));
  let diff = actual.length ^ hashB64.length;
  for (let i = 0; i < Math.min(actual.length, hashB64.length); i++) diff |= actual.charCodeAt(i) ^ hashB64.charCodeAt(i);
  return diff === 0;
}

// Valid-format dummy so unknown identifiers cost the same PBKDF2 work as
// known ones; response timing must not reveal whether an account exists.
const DUMMY_PASSWORD_HASH =
  'pbkdf2$600000$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=';

export interface AuthenticatedSession {
  user: CurrentUserResponse['user'];
  session: CurrentUserResponse['session'];
  permissions: Permission[];
}

export interface AuthService {
  register(input: unknown): Promise<RegisterResponse>;
  signIn(input: unknown): Promise<SignInResponse>;
  signOut(token: string): Promise<void>;
  authenticate(token: string): Promise<AuthenticatedSession | null>;
}

const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export function createAuthService(deps: {
  repository: AuthRepository;
  mailer: VerificationMailer;
  rateLimiter?: SignInRateLimiter;
  now?: () => Date;
}): AuthService {
  const now = deps.now ?? (() => new Date());
  const rateLimiter = deps.rateLimiter ?? new InMemorySignInRateLimiter();
  return {
    async register(input: unknown): Promise<RegisterResponse> {
      const parsed = registerRequestSchema.safeParse(input);
      if (!parsed.success) {
        throw new AuthServiceError('VALIDATION', 400, 'Invalid email or password.');
      }
      const { email, password }: RegisterRequest = parsed.data;

      if (await deps.repository.findByEmail(email)) {
        throw new AuthServiceError(
          'EMAIL_ALREADY_REGISTERED',
          409,
          'An account with this email already exists.',
        );
      }

      const verificationToken = `${crypto.randomUUID()}.${crypto.randomUUID()}`;
      const createdAt = now();
      const user: StoredUser = {
        id: crypto.randomUUID(),
        email,
        passwordHash: await hashPassword(password),
        emailVerifiedAt: null,
        verificationTokenHash: await sha256Hex(verificationToken),
        verificationExpiresAt: new Date(createdAt.getTime() + VERIFICATION_TTL_MS),
        createdAt,
        updatedAt: createdAt,
      };

      try {
        await deps.repository.create(user);
      } catch (error) {
        if (error instanceof DuplicateEmailError) {
          throw new AuthServiceError(
            'EMAIL_ALREADY_REGISTERED',
            409,
            'An account with this email already exists.',
          );
        }
        throw error;
      }

      let verificationEmailSent = true;
      try {
        await deps.mailer.sendVerificationEmail(email, verificationToken);
      } catch {
        // Account exists and is usable locally; verification can be resent.
        verificationEmailSent = false;
      }

      return {
        user: { id: user.id, email: user.email, emailVerified: false },
        verificationEmailSent,
        canUseAppLocally: true,
      };
    },

    async signIn(input: unknown): Promise<SignInResponse> {
      const parsed = signInRequestSchema.safeParse(input);
      if (!parsed.success) throw new AuthServiceError('VALIDATION', 400, 'Invalid sign-in request.');
      const { identifier, password } = parsed.data;
      const at = now();
      if (rateLimiter.isLimited(identifier, at)) {
        throw new AuthServiceError('RATE_LIMITED', 429, 'Too many attempts. Try again later.');
      }
      const user = await deps.repository.findByEmail(identifier);
      const passwordOk = await verifyPassword(password, user?.passwordHash ?? DUMMY_PASSWORD_HASH);
      // Generic error: never reveal whether identifier or password was wrong.
      if (!user || !passwordOk) {
        rateLimiter.recordFailure(identifier, at);
        throw new AuthServiceError('INVALID_CREDENTIALS', 401, 'Email or password is incorrect.');
      }
      rateLimiter.recordSuccess(identifier);
      const token = `${crypto.randomUUID()}.${crypto.randomUUID()}`;
      const expiresAt = new Date(at.getTime() + SESSION_TTL_MS);
      await deps.repository.createSession({
        id: crypto.randomUUID(), userId: user.id, tokenHash: await sha256Hex(token),
        expiresAt, createdAt: at, revokedAt: null,
      });
      return {
        user: { id: user.id, email: user.email, emailVerified: user.emailVerifiedAt !== null },
        session: { token, expiresAt: expiresAt.toISOString() },
      };
    },

    async signOut(token: string): Promise<void> {
      if (token) await deps.repository.revokeSessionByTokenHash(await sha256Hex(token), now());
    },

    async authenticate(token: string): Promise<AuthenticatedSession | null> {
      if (!token) return null;
      const session = await deps.repository.findSessionByTokenHash(await sha256Hex(token));
      if (!session || session.revokedAt || session.expiresAt.getTime() <= now().getTime()) {
        return null;
      }
      const user = await deps.repository.findById(session.userId);
      if (!user) return null;
      return {
        user: { id: user.id, email: user.email, emailVerified: user.emailVerifiedAt !== null },
        session: { expiresAt: session.expiresAt.toISOString() },
        permissions: ['auth:session:read'],
      };
    },
  };
}
