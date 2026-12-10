import { InMemoryAuthRepository } from './modules/auth/repository';
import { createAuthService, type AuthService, type VerificationMailer } from './modules/auth/service';

// Single composition root. Wire db/services here; no per-module deps files.
export interface Deps {
  authService: AuthService;
}

/**
 * STUB mailer: no email provider is configured yet (owner/provider decision
 * pending). It records nothing and never logs the token. Replace with a real
 * provider implementing VerificationMailer; service/routes stay unchanged.
 */
const stubVerificationMailer: VerificationMailer = {
  async sendVerificationEmail(email: string): Promise<void> {
    console.info(`[stub-mailer] verification email queued for ${email}`);
  },
};

export const createDeps = (): Deps => ({
  // TODO(blocker): bind a Drizzle AuthRepository once Postgres/DATABASE_URL
  // is provisioned; in-memory is dev/test only and loses data on restart.
  authService: createAuthService({
    repository: new InMemoryAuthRepository(),
    mailer: stubVerificationMailer,
  }),
});
