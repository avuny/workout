/**
 * Admin auth persistence port (Slice 2, #10). Own identity store: admin accounts
 * and admin session tokens, never the mobile `users`/`sessions` tables. The
 * Drizzle tables live in packages/db (`admin_users`, `admin_sessions`); the
 * in-memory implementation is bound only in explicit dev/test, and the
 * composition root fails closed everywhere else.
 */
export interface StoredAdmin {
  id: string;
  email: string;
  passwordHash: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

export interface StoredAdminSession {
  id: string;
  adminUserId: string;
  tokenHash: string;
  expiresAt: Date;
  createdAt: Date;
  revokedAt: Date | null;
}

export interface AdminAuthRepository {
  findByEmail(email: string): Promise<StoredAdmin | null>;
  findById(id: string): Promise<StoredAdmin | null>;
  insert(admin: StoredAdmin): Promise<StoredAdmin>;
  createSession(session: StoredAdminSession): Promise<void>;
  findSessionByTokenHash(tokenHash: string): Promise<StoredAdminSession | null>;
  revokeSession(id: string, at: Date): Promise<void>;
}

export class InMemoryAdminAuthRepository implements AdminAuthRepository {
  private readonly admins = new Map<string, StoredAdmin>();
  private readonly sessions = new Map<string, StoredAdminSession>();

  async findByEmail(email: string): Promise<StoredAdmin | null> {
    for (const admin of this.admins.values()) {
      if (admin.deletedAt === null && admin.email === email) return admin;
    }
    return null;
  }

  async findById(id: string): Promise<StoredAdmin | null> {
    const admin = this.admins.get(id);
    return admin && admin.deletedAt === null ? admin : null;
  }

  async insert(admin: StoredAdmin): Promise<StoredAdmin> {
    this.admins.set(admin.id, admin);
    return admin;
  }

  async createSession(session: StoredAdminSession): Promise<void> {
    this.sessions.set(session.tokenHash, session);
  }

  async findSessionByTokenHash(tokenHash: string): Promise<StoredAdminSession | null> {
    return this.sessions.get(tokenHash) ?? null;
  }

  async revokeSession(id: string, at: Date): Promise<void> {
    for (const session of this.sessions.values()) {
      if (session.id === id) session.revokedAt = at;
    }
  }
}
