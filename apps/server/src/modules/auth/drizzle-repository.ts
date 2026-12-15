import { and, count, desc, eq, gte, isNull, sql } from 'drizzle-orm';
import {
  claimedEntities,
  identities,
  otps,
  sessions,
  users,
  type Db,
} from '@avuny/workout-db';
import type { GuestClaimRepository, StoredClaim } from './claim';
import {
  DuplicateEmailError,
  DuplicateIdentityError,
  DuplicateUsernameError,
  type AuthRepository,
  type OtpPurpose,
  type StoredIdentity,
  type StoredOtp,
  type StoredSession,
  type StoredUser,
  type UnlinkIdentityResult,
} from './repository';

/**
 * Postgres auth repository (Neon HTTP driver, see packages/db client).
 * No interactive transactions exist over HTTP, so every multi-row
 * invariant is a single statement or a `db.batch` (one Neon
 * transaction): refresh CAS is one UPDATE ... RETURNING, OTP issue is
 * close-pending + insert in one batch, claim save is one upsert.
 */

type UserRow = typeof users.$inferSelect;
type SessionRow = typeof sessions.$inferSelect;
type OtpRow = typeof otps.$inferSelect;
type IdentityRow = typeof identities.$inferSelect;

const toUser = (row: UserRow): StoredUser => ({
  id: row.id,
  email: row.email,
  username: row.username,
  passwordHash: row.passwordHash,
  emailVerifiedAt: row.emailVerifiedAt,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
});

const toSession = (row: SessionRow): StoredSession => ({
  id: row.id,
  userId: row.userId,
  tokenHash: row.tokenHash,
  expiresAt: row.expiresAt,
  createdAt: row.createdAt,
  revokedAt: row.revokedAt,
});

const toIdentity = (row: IdentityRow): StoredIdentity => ({
  id: row.id,
  userId: row.userId,
  provider: row.provider,
  providerSubject: row.providerSubject,
  emailAtProvider: row.emailAtProvider,
  createdAt: row.createdAt,
});

const toOtp = (row: OtpRow): StoredOtp => ({
  id: row.id,
  purpose: row.purpose,
  identifier: row.identifier,
  userId: row.userId,
  otpHash: row.otpHash,
  attempts: row.attempts,
  expiresAt: row.expiresAt,
  verifiedAt: row.verifiedAt,
  consumedAt: row.consumedAt,
  createdAt: row.createdAt,
});

/** Postgres unique-violation SQLSTATE. */
function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === '23505'
  );
}

export class DrizzleAuthRepository implements AuthRepository {
  constructor(private readonly db: Db) {}

  async findByEmail(email: string): Promise<StoredUser | null> {
    const rows = await this.db.select().from(users).where(eq(users.email, email)).limit(1);
    return rows[0] ? toUser(rows[0]) : null;
  }

  async findByUsername(username: string): Promise<StoredUser | null> {
    const rows = await this.db
      .select()
      .from(users)
      .where(eq(users.username, username))
      .limit(1);
    return rows[0] ? toUser(rows[0]) : null;
  }

  async findById(id: string): Promise<StoredUser | null> {
    const rows = await this.db.select().from(users).where(eq(users.id, id)).limit(1);
    return rows[0] ? toUser(rows[0]) : null;
  }

  async create(user: StoredUser): Promise<StoredUser> {
    try {
      const rows = await this.db
        .insert(users)
        .values({
          id: user.id,
          email: user.email,
          username: user.username,
          passwordHash: user.passwordHash,
          emailVerifiedAt: user.emailVerifiedAt,
          createdAt: user.createdAt,
          updatedAt: user.updatedAt,
        })
        .returning();
      return rows[0] ? toUser(rows[0]) : user;
    } catch (error) {
      if (isUniqueViolation(error)) {
        // Name the colliding field the same way the in-memory repo does.
        if (await this.findByEmail(user.email)) throw new DuplicateEmailError(user.email);
        throw new DuplicateUsernameError(user.username);
      }
      throw error;
    }
  }

  async markEmailVerified(userId: string, at: Date): Promise<void> {
    await this.db
      .update(users)
      .set({ emailVerifiedAt: at, updatedAt: at })
      .where(eq(users.id, userId));
  }

  async updatePassword(userId: string, passwordHash: string, at: Date): Promise<void> {
    await this.db
      .update(users)
      .set({ passwordHash, updatedAt: at })
      .where(eq(users.id, userId));
  }

  async createSession(session: StoredSession): Promise<void> {
    await this.db.insert(sessions).values({
      id: session.id,
      userId: session.userId,
      tokenHash: session.tokenHash,
      expiresAt: session.expiresAt,
      revokedAt: session.revokedAt,
      createdAt: session.createdAt,
    });
  }

  async findSessionByTokenHash(tokenHash: string): Promise<StoredSession | null> {
    const rows = await this.db
      .select()
      .from(sessions)
      .where(eq(sessions.tokenHash, tokenHash))
      .limit(1);
    return rows[0] ? toSession(rows[0]) : null;
  }

  async revokeSessionByTokenHash(tokenHash: string, revokedAt: Date): Promise<boolean> {
    // Single-statement compare-and-set: exactly one concurrent refresh
    // transitions the row and gets a row back.
    const rows = await this.db
      .update(sessions)
      .set({ revokedAt })
      .where(and(eq(sessions.tokenHash, tokenHash), isNull(sessions.revokedAt)))
      .returning({ id: sessions.id });
    return rows.length === 1;
  }

  async revokeAllSessions(userId: string, revokedAt: Date): Promise<void> {
    await this.db
      .update(sessions)
      .set({ revokedAt })
      .where(and(eq(sessions.userId, userId), isNull(sessions.revokedAt)));
  }

  async createOtp(otp: StoredOtp): Promise<void> {
    // Close pending challenges and insert the new one atomically.
    await this.db.batch([
      this.db
        .update(otps)
        .set({ consumedAt: otp.createdAt })
        .where(
          and(
            eq(otps.identifier, otp.identifier),
            eq(otps.purpose, otp.purpose),
            isNull(otps.consumedAt),
            isNull(otps.verifiedAt),
          ),
        ),
      this.db.insert(otps).values({
        id: otp.id,
        purpose: otp.purpose,
        identifier: otp.identifier,
        userId: otp.userId,
        otpHash: otp.otpHash,
        attempts: otp.attempts,
        expiresAt: otp.expiresAt,
        verifiedAt: otp.verifiedAt,
        consumedAt: otp.consumedAt,
        createdAt: otp.createdAt,
      }),
    ]);
  }

  async findOtpById(id: string): Promise<StoredOtp | null> {
    const rows = await this.db.select().from(otps).where(eq(otps.id, id)).limit(1);
    return rows[0] ? toOtp(rows[0]) : null;
  }

  async mostRecentOtp(identifier: string, purpose: OtpPurpose): Promise<StoredOtp | null> {
    const rows = await this.db
      .select()
      .from(otps)
      .where(and(eq(otps.identifier, identifier), eq(otps.purpose, purpose)))
      .orderBy(desc(otps.createdAt))
      .limit(1);
    return rows[0] ? toOtp(rows[0]) : null;
  }

  async countOtpsSince(identifier: string, purpose: OtpPurpose, since: Date): Promise<number> {
    const rows = await this.db
      .select({ value: count() })
      .from(otps)
      .where(
        and(
          eq(otps.identifier, identifier),
          eq(otps.purpose, purpose),
          gte(otps.createdAt, since),
        ),
      );
    return rows[0]?.value ?? 0;
  }

  async incrementOtpAttempts(id: string): Promise<number> {
    const rows = await this.db
      .update(otps)
      .set({ attempts: sql`${otps.attempts} + 1` })
      .where(eq(otps.id, id))
      .returning({ attempts: otps.attempts });
    return rows[0]?.attempts ?? 0;
  }

  async consumeOtp(id: string, at: Date, verified: boolean): Promise<boolean> {
    // Single-statement compare-and-set: exactly one concurrent verify
    // transitions the row and gets a row back (review F1 on #49).
    const rows = await this.db
      .update(otps)
      .set(verified ? { consumedAt: at, verifiedAt: at } : { consumedAt: at })
      .where(and(eq(otps.id, id), isNull(otps.consumedAt)))
      .returning({ id: otps.id });
    return rows.length === 1;
  }

  async listIdentities(userId: string): Promise<StoredIdentity[]> {
    const rows = await this.db
      .select()
      .from(identities)
      .where(eq(identities.userId, userId))
      .orderBy(identities.createdAt);
    return rows.map(toIdentity);
  }

  async findIdentity(
    provider: StoredIdentity['provider'],
    providerSubject: string,
  ): Promise<StoredIdentity | null> {
    const rows = await this.db
      .select()
      .from(identities)
      .where(
        and(
          eq(identities.provider, provider),
          eq(identities.providerSubject, providerSubject),
        ),
      )
      .limit(1);
    return rows[0] ? toIdentity(rows[0]) : null;
  }

  async createIdentity(identity: StoredIdentity): Promise<StoredIdentity> {
    try {
      const rows = await this.db
        .insert(identities)
        .values({
          id: identity.id,
          userId: identity.userId,
          provider: identity.provider,
          providerSubject: identity.providerSubject,
          emailAtProvider: identity.emailAtProvider,
          createdAt: identity.createdAt,
        })
        .returning();
      return rows[0] ? toIdentity(rows[0]) : identity;
    } catch (error) {
      // Unique (provider, subject) or (user, provider): one generic
      // refusal, the colliding account is never named.
      if (isUniqueViolation(error)) throw new DuplicateIdentityError();
      throw error;
    }
  }

  async unlinkIdentity(
    userId: string,
    provider: StoredIdentity['provider'],
  ): Promise<UnlinkIdentityResult> {
    // One statement (#6): the user row is locked first so parallel
    // unlinks for the same account serialise, and the delete only
    // happens while another sign-in method remains (password counts
    // when set). Two parallel unlinks cannot each see two methods and
    // remove both. No row back = refused or absent; one follow-up read
    // names which, without revealing anything about other accounts.
    const deleted = await this.db.execute(sql`
      with locked as (
        select id, password_hash from users where id = ${userId} for update
      )
      delete from identities
      where user_id = ${userId}
        and provider = ${provider}
        and exists (select 1 from locked)
        and (
          (select count(*) from identities where user_id = ${userId})
          + (select case when password_hash is not null then 1 else 0 end from locked)
        ) > 1
      returning id
    `);
    if (deleted.rows.length === 1) return 'unlinked';
    const rows = await this.db
      .select({ id: identities.id })
      .from(identities)
      .where(and(eq(identities.userId, userId), eq(identities.provider, provider)))
      .limit(1);
    return rows.length === 1 ? 'last_method' : 'not_linked';
  }
}

export class DrizzleGuestClaimRepository implements GuestClaimRepository {
  constructor(private readonly db: Db) {}

  async find(type: string, clientId: string): Promise<StoredClaim | null> {
    const rows = await this.db
      .select()
      .from(claimedEntities)
      .where(
        and(eq(claimedEntities.entityType, type), eq(claimedEntities.clientId, clientId)),
      )
      .limit(1);
    const row = rows[0];
    return row
      ? {
          userId: row.userId,
          type: row.entityType,
          clientId: row.clientId,
          clientUpdatedAt: row.clientUpdatedAt,
          claimedAt: row.claimedAt,
        }
      : null;
  }

  async save(claim: StoredClaim): Promise<StoredClaim | null> {
    // Monotonic upsert (review F2 on #49): the conflict update applies
    // only for the same owner with a strictly newer client_updated_at,
    // enforced by Postgres in the statement itself, so two concurrent
    // claims cannot move the row backwards or steal another account's
    // row. No row back = nothing moved.
    const rows = await this.db
      .insert(claimedEntities)
      .values({
        id: crypto.randomUUID(),
        userId: claim.userId,
        entityType: claim.type,
        clientId: claim.clientId,
        clientUpdatedAt: claim.clientUpdatedAt,
        claimedAt: claim.claimedAt,
      })
      .onConflictDoUpdate({
        target: [claimedEntities.entityType, claimedEntities.clientId],
        set: {
          userId: claim.userId,
          clientUpdatedAt: claim.clientUpdatedAt,
          claimedAt: claim.claimedAt,
        },
        where: sql`${claimedEntities.userId} = excluded.user_id
          and excluded.client_updated_at > ${claimedEntities.clientUpdatedAt}`,
      })
      .returning();
    const row = rows[0];
    return row
      ? {
          userId: row.userId,
          type: row.entityType,
          clientId: row.clientId,
          clientUpdatedAt: row.clientUpdatedAt,
          claimedAt: row.claimedAt,
        }
      : null;
  }
}
