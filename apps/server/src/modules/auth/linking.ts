import {
  linkIdentityRequestSchema,
  unlinkIdentityRequestSchema,
  type IdentityProvider,
  type LinkedIdentitiesResponse,
} from '@avuny/workout-contracts';
import {
  DuplicateIdentityError,
  type AuthRepository,
  type StoredIdentity,
  type StoredUser,
} from './repository';

/**
 * Account linking (#6, P1-S1-T4), domain tier. Rules:
 * - Linking requires the signed-in account. A provider sign-in whose
 *   verified email matches an existing account prompts to link and
 *   never silently merges (board default, #18 7726923070): silently
 *   merging on a matching email is an account-takeover path when a
 *   provider verifies email loosely.
 * - The last remaining sign-in method cannot be unlinked, enforced in
 *   the repository operation itself, not by a disabled button.
 * - Provider tokens are verified through the verifier port below. No
 *   provider is configured yet (OAuth apps/credentials are #4/#5 plus
 *   owner config), so the bound verifier fails closed and the API/UI
 *   say so honestly — the same pattern as the stub OTP mailer.
 */

export type LinkingErrorCode =
  | 'VALIDATION' | 'UNAUTHORIZED' | 'RATE_LIMITED'
  | 'IDENTITY_ALREADY_LINKED' | 'IDENTITY_NOT_LINKED' | 'UNLINK_LAST_METHOD'
  | 'PROVIDER_NOT_CONFIGURED' | 'PROVIDER_TOKEN_INVALID' | 'PROVIDER_EMAIL_UNVERIFIED';

export class LinkingError extends Error {
  constructor(
    readonly code: LinkingErrorCode,
    readonly status: 400 | 401 | 404 | 409 | 429 | 503,
    message: string,
  ) { super(message); this.name = 'LinkingError'; }
}

/** What a provider token proves once verified. Never logged. */
export interface VerifiedProviderIdentity {
  subject: string;
  email: string | null;
  emailVerified: boolean;
}

export class ProviderNotConfiguredError extends Error {
  constructor() { super('Provider not configured'); this.name = 'ProviderNotConfiguredError'; }
}
export class ProviderTokenInvalidError extends Error {
  constructor() { super('Provider token invalid'); this.name = 'ProviderTokenInvalidError'; }
}

/**
 * Verifier port: #4 binds real Google/Facebook/Apple verification here
 * (JWKS / token introspection with owner-configured client ids; no
 * provider secrets in the repo or client bundle). Implementations
 * throw ProviderNotConfiguredError / ProviderTokenInvalidError.
 */
export interface ProviderVerifier {
  verify(provider: IdentityProvider, providerToken: string)
    : Promise<VerifiedProviderIdentity>;
}

/** Fail-closed default until provider config exists. */
export const unconfiguredProviderVerifier: ProviderVerifier = {
  async verify() { throw new ProviderNotConfiguredError(); },
};

/**
 * Where a verified provider identity resolves (#6 criterion 1, used by
 * #4 social sign-in): an already-linked identity resolves to its one
 * account; a verified email matching an existing account is
 * `link_required` — the owner signs in and links, no duplicate account
 * is created and nothing merges silently; otherwise it is a new
 * account for #4 to create. Callers must map `link_required`
 * generically so account existence is not leaked to strangers.
 */
export type ProviderAccountResolution =
  | { status: 'linked'; userId: string }
  | { status: 'link_required'; userId: string }
  | { status: 'new_account' };

export interface LinkingService {
  listIdentities(user: StoredUser): Promise<LinkedIdentitiesResponse>;
  linkIdentity(user: StoredUser, input: unknown): Promise<LinkedIdentitiesResponse>;
  unlinkIdentity(user: StoredUser, input: unknown): Promise<LinkedIdentitiesResponse>;
  resolveProviderAccount(
    provider: IdentityProvider,
    verified: VerifiedProviderIdentity,
  ): Promise<ProviderAccountResolution>;
}

export function createLinkingService(deps: {
  repository: AuthRepository;
  verifier?: ProviderVerifier;
  /** Shared sign-in rate limiter, keyed per user for link attempts. */
  rateLimiter?: {
    isLimited(key: string, now: Date): boolean;
    recordFailure(key: string, now: Date): void;
    recordSuccess(key: string): void;
  };
  now?: () => Date;
}): LinkingService {
  const now = deps.now ?? (() => new Date());
  const verifier = deps.verifier ?? unconfiguredProviderVerifier;

  async function snapshot(user: StoredUser): Promise<LinkedIdentitiesResponse> {
    const identities = await deps.repository.listIdentities(user.id);
    const hasPassword = user.passwordHash !== null;
    return {
      identities: identities.map((i) => ({
        provider: i.provider,
        email: i.emailAtProvider,
        linkedAt: i.createdAt.toISOString(),
      })),
      hasPassword,
      signInMethodCount: identities.length + (hasPassword ? 1 : 0),
    };
  }

  function requireVerifiedEmail(verified: VerifiedProviderIdentity): string {
    if (!verified.email || !verified.emailVerified) {
      throw new LinkingError(
        'PROVIDER_EMAIL_UNVERIFIED', 400,
        'That provider account does not have a verified email, so it cannot be linked.');
    }
    return verified.email.trim().toLowerCase();
  }

  const service: LinkingService = {
    listIdentities: snapshot,

    async linkIdentity(user, input) {
      const parsed = linkIdentityRequestSchema.safeParse(input);
      if (!parsed.success) {
        throw new LinkingError('VALIDATION', 400, 'Invalid link request.');
      }
      const { provider, providerToken } = parsed.data;
      const limitKey = `link:${user.id}`;
      if (deps.rateLimiter?.isLimited(limitKey, now())) {
        throw new LinkingError('RATE_LIMITED', 429, 'Too many attempts. Try again later.');
      }
      let verified: VerifiedProviderIdentity;
      try {
        verified = await verifier.verify(provider, providerToken);
      } catch (error) {
        if (error instanceof ProviderNotConfiguredError) {
          throw new LinkingError(
            'PROVIDER_NOT_CONFIGURED', 503, 'That provider is not available yet.');
        }
        if (error instanceof ProviderTokenInvalidError) {
          deps.rateLimiter?.recordFailure(limitKey, now());
          throw new LinkingError(
            'PROVIDER_TOKEN_INVALID', 401,
            'That provider sign-in could not be verified. Please try again.');
        }
        throw error;
      }
      const email = requireVerifiedEmail(verified);

      const existing = await deps.repository.findIdentity(provider, verified.subject);
      if (existing) {
        // Idempotent for the owner; generic refusal for anyone else so
        // the other account is never revealed.
        if (existing.userId === user.id) return snapshot(user);
        throw new LinkingError(
          'IDENTITY_ALREADY_LINKED', 409,
          'That provider account is already linked to an account.');
      }
      // A provider email that belongs to a different account must not be
      // attached here: resolution by verified email would then point at
      // two accounts. The owner of that email links from their session.
      const emailOwner = await deps.repository.findByEmail(email);
      if (emailOwner && emailOwner.id !== user.id) {
        throw new LinkingError(
          'IDENTITY_ALREADY_LINKED', 409,
          'That provider account is already linked to an account.');
      }
      const identity: StoredIdentity = {
        id: crypto.randomUUID(),
        userId: user.id,
        provider,
        providerSubject: verified.subject,
        emailAtProvider: email,
        createdAt: now(),
      };
      try {
        await deps.repository.createIdentity(identity);
      } catch (error) {
        if (error instanceof DuplicateIdentityError) {
          throw new LinkingError(
            'IDENTITY_ALREADY_LINKED', 409,
            'That provider account is already linked to an account.');
        }
        throw error;
      }
      deps.rateLimiter?.recordSuccess(limitKey);
      return snapshot(user);
    },

    async unlinkIdentity(user, input) {
      const parsed = unlinkIdentityRequestSchema.safeParse(input);
      if (!parsed.success) {
        throw new LinkingError('VALIDATION', 400, 'Invalid unlink request.');
      }
      const result = await deps.repository.unlinkIdentity(user.id, parsed.data.provider);
      if (result === 'not_linked') {
        throw new LinkingError(
          'IDENTITY_NOT_LINKED', 404, 'That provider is not linked to your account.');
      }
      if (result === 'last_method') {
        throw new LinkingError(
          'UNLINK_LAST_METHOD', 409,
          'You cannot unlink your last remaining sign-in method. '
          + 'Add another way to sign in first.');
      }
      return snapshot(user);
    },

    async resolveProviderAccount(provider, verified) {
      const existing = await deps.repository.findIdentity(provider, verified.subject);
      if (existing) return { status: 'linked', userId: existing.userId };
      const email = requireVerifiedEmail(verified);
      const emailOwner = await deps.repository.findByEmail(email);
      if (emailOwner) return { status: 'link_required', userId: emailOwner.id };
      return { status: 'new_account' };
    },
  };
  return service;
}
