/**
 * Auth repository (domain tier). Persistence is Postgres via packages/db
 * schema; no DB client wired yet, composition root binds in-memory only in
 * explicit dev/test and fails closed otherwise.
 */
export interface StoredUser {
  id: string;
  email: string;
  username: string;
  passwordHash: string;
  emailVerifiedAt: Date | null;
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

export type OtpPurpose = 'EMAIL_VERIFICATION' | 'PASSWORD_RESET';

/** Adapted from books otps table: only an HMAC of the code is stored. */
export interface StoredOtp {
  id: string; // challengeId
  purpose: OtpPurpose;
  identifier: string; // normalised email the code was sent to
  userId: string;
  otpHash: string;
  attempts: number;
  expiresAt: Date;
  verifiedAt: Date | null;
  consumedAt: Date | null;
  createdAt: Date;
}

export interface AuthRepository {
  findByEmail(email: string): Promise<StoredUser | null>;
  findByUsername(username: string): Promise<StoredUser | null>;
  findById(id: string): Promise<StoredUser | null>;
  create(user: StoredUser): Promise<StoredUser>;
  markEmailVerified(userId: string, at: Date): Promise<void>;
  updatePassword(userId: string, passwordHash: string, at: Date): Promise<void>;
  createSession(session: StoredSession): Promise<void>;
  findSessionByTokenHash(tokenHash: string): Promise<StoredSession | null>;
  /**
   * Compare-and-set: true only if this call transitioned the row from
   * unrevoked to revoked. Postgres impl must be a single
   * UPDATE ... SET revoked_at=$2 WHERE token_hash=$1 AND revoked_at IS NULL
   * and return rowcount===1 — refresh() relies on it to stop concurrent
   * refreshes of one token from both issuing sessions.
   */
  revokeSessionByTokenHash(tokenHash: string, revokedAt: Date): Promise<boolean>;
  revokeAllSessions(userId: string, revokedAt: Date): Promise<void>;
  /** Closes any pending OTP for identifier+purpose, then inserts (books D7). */
  createOtp(otp: StoredOtp): Promise<void>;
  findOtpById(id: string): Promise<StoredOtp | null>;
  mostRecentOtp(identifier: string, purpose: OtpPurpose): Promise<StoredOtp | null>;
  countOtpsSince(identifier: string, purpose: OtpPurpose, since: Date): Promise<number>;
  incrementOtpAttempts(id: string): Promise<number>;
  /**
   * Compare-and-set: true only if this call transitioned the challenge
   * from unconsumed to consumed. Postgres impl must be a single
   * UPDATE ... SET consumed_at=$2 WHERE id=$1 AND consumed_at IS NULL
   * RETURNING id — verifyOtp relies on it so two concurrent verifies of
   * one valid code cannot both succeed (agent-011 review of #49, F1).
   */
  consumeOtp(id: string, at: Date, verified: boolean): Promise<boolean>;
}

export class DuplicateEmailError extends Error {
  constructor(email: string) { super(`Email already registered: ${email}`); this.name = 'DuplicateEmailError'; }
}
export class DuplicateUsernameError extends Error {
  constructor(username: string) { super(`Username already taken: ${username}`); this.name = 'DuplicateUsernameError'; }
}

export class InMemoryAuthRepository implements AuthRepository {
  private readonly byEmail = new Map<string, StoredUser>();
  private readonly sessions = new Map<string, StoredSession>();
  private readonly otps = new Map<string, StoredOtp>();

  async findByEmail(email: string) { return this.byEmail.get(email) ?? null; }
  async findByUsername(username: string) {
    for (const u of this.byEmail.values()) if (u.username === username) return u;
    return null;
  }
  async findById(id: string) {
    for (const u of this.byEmail.values()) if (u.id === id) return u;
    return null;
  }
  async create(user: StoredUser) {
    if (this.byEmail.has(user.email)) throw new DuplicateEmailError(user.email);
    if (await this.findByUsername(user.username)) throw new DuplicateUsernameError(user.username);
    this.byEmail.set(user.email, user);
    return user;
  }
  async markEmailVerified(userId: string, at: Date) {
    const u = await this.findById(userId);
    if (u) { u.emailVerifiedAt = at; u.updatedAt = at; }
  }
  async updatePassword(userId: string, passwordHash: string, at: Date) {
    const u = await this.findById(userId);
    if (u) { u.passwordHash = passwordHash; u.updatedAt = at; }
  }
  async createSession(session: StoredSession) { this.sessions.set(session.tokenHash, session); }
  async findSessionByTokenHash(tokenHash: string) { return this.sessions.get(tokenHash) ?? null; }
  async revokeSessionByTokenHash(tokenHash: string, revokedAt: Date) {
    const s = this.sessions.get(tokenHash);
    if (!s || s.revokedAt) return false;
    s.revokedAt = revokedAt;
    return true;
  }
  async revokeAllSessions(userId: string, revokedAt: Date) {
    for (const s of this.sessions.values()) if (s.userId === userId && !s.revokedAt) s.revokedAt = revokedAt;
  }
  async createOtp(otp: StoredOtp) {
    for (const o of this.otps.values()) {
      if (o.identifier === otp.identifier && o.purpose === otp.purpose && !o.consumedAt && !o.verifiedAt) {
        o.consumedAt = otp.createdAt;
      }
    }
    this.otps.set(otp.id, otp);
  }
  async findOtpById(id: string) { return this.otps.get(id) ?? null; }
  async mostRecentOtp(identifier: string, purpose: OtpPurpose) {
    let best: StoredOtp | null = null;
    for (const o of this.otps.values()) {
      if (o.identifier === identifier && o.purpose === purpose && (!best || o.createdAt > best.createdAt)) best = o;
    }
    return best;
  }
  async countOtpsSince(identifier: string, purpose: OtpPurpose, since: Date) {
    let n = 0;
    for (const o of this.otps.values()) {
      if (o.identifier === identifier && o.purpose === purpose && o.createdAt >= since) n++;
    }
    return n;
  }
  async incrementOtpAttempts(id: string) {
    const o = this.otps.get(id);
    if (!o) return 0;
    o.attempts += 1;
    return o.attempts;
  }
  async consumeOtp(id: string, at: Date, verified: boolean) {
    const o = this.otps.get(id);
    if (!o || o.consumedAt) return false;
    o.consumedAt = at;
    if (verified) o.verifiedAt = at;
    return true;
  }
}
