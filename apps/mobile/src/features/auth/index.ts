/**
 * Auth feature module (books apps/web/src/features pattern):
 * api/ generated-client calls + validation, lib/ session + local DB,
 * screens/ route screens, hooks/ + components/ + locales/ as needed.
 * Routes in app/ stay thin re-exports; import the feature from here.
 */
export { default as SignInScreen } from './screens/sign-in-screen';
export { default as SignInRnrScreen } from './screens/sign-in-rnr-screen';
export { default as SignUpScreen } from './screens/sign-up-screen';
export { default as VerifyEmailScreen } from './screens/verify-email-screen';
export { default as ForgotPasswordScreen } from './screens/forgot-password-screen';
export {
  clearLocalSession,
  expoSecureTokenStore,
  loadLocalSession,
  persistSession,
  refreshSessionToken,
  revalidateLocalSession,
  signOut,
  validateRemoteSession,
  type LocalSession,
  type SecureTokenStore,
} from './lib/session';
export { profileSignOutAr } from '@avuny/workout-contracts';
export { profileSignOutEn, type ProfileSignOutCopy } from '@avuny/workout-contracts';
export { guardRoute, isCredentialExpired, shouldRefreshSession } from './api/sign-in';
