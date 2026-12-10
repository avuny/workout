import {
  registerRequestSchema,
  type RegisterRequest,
  type RegisterResponse,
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
    readonly code: 'VALIDATION' | 'EMAIL_ALREADY_REGISTERED',
    readonly status: 400 | 409,
    message: string,
  ) {
    super(message);
    this.name = 'AuthServiceError';
  }
}

const PBKDF2_ITERATIONS = 100_000;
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

export interface AuthService {
  register(input: unknown): Promise<RegisterResponse>;
}

export function createAuthService(deps: {
  repository: AuthRepository;
  mailer: VerificationMailer;
  now?: () => Date;
}): AuthService {
  const now = deps.now ?? (() => new Date());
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
  };
}
