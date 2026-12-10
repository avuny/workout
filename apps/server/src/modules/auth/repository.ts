/**
 * Auth repository (domain tier). The interface is the contract the service
 * depends on; persistence is Postgres via packages/db `users` schema.
 *
 * TODO(blocker): no DATABASE_URL / DB client is wired in the scaffold yet,
 * so the composition root currently binds the in-memory implementation
 * (dev/test only, data lost on restart). Swap in a Drizzle implementation
 * of this interface when Postgres is provisioned — service/routes unchanged.
 */
export interface StoredUser {
  id: string;
  email: string;
  passwordHash: string;
  emailVerifiedAt: Date | null;
  verificationTokenHash: string | null;
  verificationExpiresAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface StoredSession {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  createdAt: Date;
  revokedAt: Date | null;
}

export interface AuthRepository {
  findByEmail(email: string): Promise<StoredUser | null>;
  /** Must reject if the email already exists (unique constraint in Postgres). */
  create(user: StoredUser): Promise<StoredUser>;
  createSession(session: StoredSession): Promise<void>;
  revokeSessionByTokenHash(tokenHash: string, revokedAt: Date): Promise<boolean>;
}

export class DuplicateEmailError extends Error {
  constructor(email: string) {
    super(`Email already registered: ${email}`);
    this.name = 'DuplicateEmailError';
  }
}

export class InMemoryAuthRepository implements AuthRepository {
  private readonly byEmail = new Map<string, StoredUser>();
  private readonly sessions = new Map<string, StoredSession>();

  async findByEmail(email: string): Promise<StoredUser | null> {
    return this.byEmail.get(email) ?? null;
  }

  async create(user: StoredUser): Promise<StoredUser> {
    if (this.byEmail.has(user.email)) {
      throw new DuplicateEmailError(user.email);
    }
    this.byEmail.set(user.email, user);
    return user;
  }

  async createSession(session: StoredSession): Promise<void> {
    this.sessions.set(session.tokenHash, session);
  }

  async revokeSessionByTokenHash(tokenHash: string, revokedAt: Date): Promise<boolean> {
    const session = this.sessions.get(tokenHash);
    if (!session || session.revokedAt) return false;
    session.revokedAt = revokedAt;
    return true;
  }
}
