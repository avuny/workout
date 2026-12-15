import {
  adminSignInRequestSchema,
  type AdminSessionResponse,
  type AdminSignInResponse,
  type Permission,
} from '@avuny/workout-contracts';
import { DUMMY_PASSWORD_HASH, hashPassword, sha256Hex, verifyPassword } from '@avuny/workout-utils';
import type { AdminAuthRepository, StoredAdmin } from './repository';
import type { AuthPrincipal } from '../../route-builder';

/** What an admin account may do on this server: slides (Slice 2) + catalog (Slice 3) + audit trail + plans/limits (#27). */
export const ADMIN_PERMISSIONS: Permission[] = [
  'slides:write',
  'catalog:write',
  'audit:read',
  'plans:write',
  'users:override',
];

const ADMIN_SESSION_TTL_MS = 12 * 60 * 60 * 1000;

export type AdminAuthErrorCode = 'VALIDATION' | 'INVALID_CREDENTIALS' | 'UNAUTHORIZED' | 'FORBIDDEN';

export class AdminAuthServiceError extends Error {
  constructor(
    readonly code: AdminAuthErrorCode,
    readonly status: 400 | 401 | 403,
    message: string,
  ) {
    super(message);
    this.name = 'AdminAuthServiceError';
  }
}

export interface AdminAuthService {
  /** Creates the account if it is absent. Used by the documented seed path. */
  seed(input: { email: string; password: string }): Promise<{ created: boolean }>;
  signIn(input: unknown): Promise<AdminSignInResponse>;
  signOut(token: string): Promise<void>;
  authenticate(token: string): Promise<AuthPrincipal | null>;
  session(token: string): Promise<AdminSessionResponse>;
}

function account(admin: StoredAdmin): { id: string; email: string } {
  return { id: admin.id, email: admin.email };
}

export function createAdminAuthService(deps: {
  repository: AdminAuthRepository;
  now?: () => Date;
  newId?: () => string;
}): AdminAuthService {
  const now = deps.now ?? (() => new Date());
  const newId = deps.newId ?? (() => crypto.randomUUID());

  async function liveSession(token: string): Promise<{ admin: StoredAdmin; expiresAt: Date } | null> {
    if (!token) return null;
    const row = await deps.repository.findSessionByTokenHash(await sha256Hex(token));
    if (!row || row.revokedAt !== null) return null;
    const at = now();
    if (row.expiresAt.getTime() <= at.getTime()) return null;
    const admin = await deps.repository.findById(row.adminUserId);
    if (!admin || !admin.isActive) return null;
    return { admin, expiresAt: row.expiresAt };
  }

  return {
    async seed(input) {
      const email = input.email.trim().toLowerCase();
      const existing = await deps.repository.findByEmail(email);
      if (existing) return { created: false };
      const at = now();
      await deps.repository.insert({
        id: newId(),
        email,
        passwordHash: await hashPassword(input.password),
        isActive: true,
        createdAt: at,
        updatedAt: at,
        deletedAt: null,
      });
      return { created: true };
    },

    async signIn(input) {
      const parsed = adminSignInRequestSchema.safeParse(input);
      if (!parsed.success) {
        throw new AdminAuthServiceError('VALIDATION', 400, 'Enter an email and a password.');
      }
      const admin = await deps.repository.findByEmail(parsed.data.email);
      // Always run a verification, even for an unknown email, so the response
      // time does not reveal whether the account exists.
      const matches = await verifyPassword(parsed.data.password, admin?.passwordHash ?? DUMMY_PASSWORD_HASH);
      if (!admin || !admin.isActive || !matches) {
        throw new AdminAuthServiceError('INVALID_CREDENTIALS', 401, 'Email or password is incorrect.');
      }
      const at = now();
      const token = `${crypto.randomUUID()}.${crypto.randomUUID()}`;
      const expiresAt = new Date(at.getTime() + ADMIN_SESSION_TTL_MS);
      await deps.repository.createSession({
        id: newId(),
        adminUserId: admin.id,
        tokenHash: await sha256Hex(token),
        expiresAt,
        createdAt: at,
        revokedAt: null,
      });
      return {
        token,
        expiresAt: expiresAt.toISOString(),
        admin: account(admin),
        permissions: ADMIN_PERMISSIONS,
      };
    },

    async signOut(token) {
      if (!token) return;
      const row = await deps.repository.findSessionByTokenHash(await sha256Hex(token));
      if (row && row.revokedAt === null) await deps.repository.revokeSession(row.id, now());
    },

    async authenticate(token) {
      const live = await liveSession(token);
      if (!live) return null;
      return { userId: live.admin.id, permissions: ADMIN_PERMISSIONS };
    },

    async session(token) {
      const live = await liveSession(token);
      if (!live) {
        throw new AdminAuthServiceError('UNAUTHORIZED', 401, 'Sign in to continue.');
      }
      return {
        admin: account(live.admin),
        permissions: ADMIN_PERMISSIONS,
        expiresAt: live.expiresAt.toISOString(),
      };
    },
  };
}
