import type { MessageEntry } from './catalogue';

/**
 * English catalogue (#131), source of the key space.
 *
 * Onboarding, tab, auth and Profile strings are extracted and wired
 * (#156, then auth and Profile adoption). Log In strings are the ones
 * named in #131;
 * that screen is Codex's and is not edited here, so its keys wait
 * for its owner.
 */
export const en = {
  'common.loading': 'Loading…',

  'tabs.profile': 'Profile',
  'tabs.history': 'History',
  'tabs.workout': 'Workout',
  'tabs.exercises': 'Exercises',
  'tabs.measure': 'Measure',

  'onboarding.train.title': 'Train Your Way',
  'onboarding.train.body':
    'Build a plan around the equipment you actually have and the days you actually train.',
  'onboarding.track.title': 'Track Every Rep',
  'onboarding.track.body':
    'Log every set as you finish it, and see the week fill in without a spreadsheet.',
  'onboarding.progress.title': 'See Your Progress',
  'onboarding.progress.body':
    'Watch the numbers move over weeks, not sessions, and know when to add weight.',
  'onboarding.next': 'Next',
  'onboarding.getStarted': 'Get Started',
  'onboarding.skip': 'Skip',
  'onboarding.stepOf': 'Step {step} of {total}',
  'onboarding.stepOfCurrent': 'Step {step} of {total}, current',
  'onboarding.illustration': '{title} illustration',

  'templates.exerciseCount': {
    one: '{count} exercise',
    other: '{count} exercises',
  },
  'templates.setCount': {
    one: '{count} set',
    other: '{count} sets',
  },
  'workout.targetMinutes': {
    one: '{count} min target',
    other: '{count} min target',
  },

  'auth.signIn.welcomeBack': 'Welcome Back',
  'auth.signIn.subtitle': 'Continue your journey. Get stronger every day.',
  'auth.signIn.logIn': 'Log In',
  'auth.signIn.signUp': 'Sign Up',
  'auth.signIn.emailOrUsername': 'Email or Username',
  'auth.signIn.password': 'Password',
  'auth.signIn.rememberMe': 'Remember me',
  'auth.signIn.forgotPassword': 'Forgot Password?',
  'auth.signIn.signIn': 'Sign In',
  'auth.signIn.orContinueWith': 'Or continue with',
  'auth.signIn.google': 'Google',
  'auth.signIn.apple': 'Apple',
  'auth.signIn.continueWithoutAccount': 'Continue Without an Account',

  'auth.signUp.title': 'Create Your Account',
  'auth.signUp.subtitle': 'Start building your stronger self.',
  'auth.signUp.email': 'Email address',
  'auth.signUp.username': 'Username',
  'auth.signUp.usernamePlaceholder': 'Choose a username',
  'auth.signUp.password': 'Password',
  'auth.signUp.passwordPlaceholder': 'Create a password',
  'auth.signUp.passwordHelper': 'Minimum 8 characters',
  'auth.signUp.orContinueWith': 'Or continue with',
  'auth.signUp.google': 'Google',
  'auth.signUp.apple': 'Apple',
  'auth.signUp.createAccount': 'Create Account',
  'auth.signUp.creating': 'Creating…',
  'auth.signUp.logIn': 'Log In',
  'auth.signUp.signUp': 'Sign Up',
  'auth.signUp.emailPlaceholder': 'you@example.com',
  'auth.signUp.providerUnavailable':
    '{provider} sign-up is not available yet. Use your email and password for now.',

  'auth.forgot.title': 'Forgot Your Password?',
  'auth.forgot.subtitle':
    'Enter your email or username and we will send a 6-digit reset code.',
  'auth.forgot.backToSignIn': 'Back to Sign In',
  'auth.forgot.emailOrUsername': 'Email or Username',
  'auth.forgot.emailOrUsernamePlaceholder': 'Enter email or username',
  'auth.forgot.sendResetCode': 'Send Reset Code',
  'auth.forgot.enterEmailOrUsername': 'Enter your email or username.',
  'auth.forgot.codeSent': 'We sent a 6-digit code to your email.',
  'auth.forgot.deliveryNotConfigured':
    'Email delivery is not configured yet, so no code was sent. If you have a code, enter it below.',
  'auth.forgot.codeOnItsWay':
    'If an account matches that email or username, a code is on its way.',
  'auth.forgot.resetTitle': 'Reset Password',
  'auth.forgot.resetSubtitle': 'Enter the 6-digit code and choose a new password.',
  'auth.forgot.newPassword': 'New Password',
  'auth.forgot.newPasswordPlaceholder': 'At least 8 characters',
  'auth.forgot.passwordHelper': 'Minimum 8 characters',
  'auth.forgot.confirmNewPassword': 'Confirm New Password',
  'auth.forgot.confirmPlaceholder': 'Repeat the new password',
  'auth.forgot.resetPassword': 'Reset Password',
  'auth.forgot.requestAnotherCode': 'Request Another Code',
  'auth.forgot.passwordsDoNotMatch': 'Passwords do not match.',
  'auth.forgot.codeDidNotWork':
    'That code did not work. Request a new code and try again.',

  'auth.verify.title': 'Verify Your Email',
  'auth.verify.verify': 'Verify',
  'auth.verify.verifying': 'Verifying…',
  'auth.verify.resendCode': 'Resend Code',
  'auth.verify.continueToApp': 'Continue to App',
  'auth.verify.codeSentTo': 'We sent a 6-digit verification code to {email}',
  'auth.verify.yourEmail': 'your email',
  'auth.verify.deliveryNotConfigured':
    'Email delivery is not configured yet, so no code was sent. You can verify later from Profile.',
  'auth.verify.verified': 'Email verified.',
  'auth.verify.resendCountdown': 'Resend Code ({countdown})',

  'profile.title': 'Profile',
  'profile.verifyEmail': 'Verify email',
  'profile.hint': 'Signing out keeps your local data on this device.',
  'profile.signOut': 'Sign out',
  'profile.confirmTitle': 'Sign out?',
  'profile.confirmBody':
    'Signing out ends this session on this device. Your workouts, templates and exercises stay saved on this device — sign back in with the same account to see them again. Nothing is deleted.',
  'profile.confirmSavedAccount':
    'Your email or username may stay listed on the sign-in screen for quicker sign-in; you can remove it there.',
  'profile.confirmYes': 'Sign out',
  'profile.confirmNo': 'Stay signed in',
  'profile.signingOut': 'Signing out…',
  'profile.signOutError': 'Sign-out did not finish. You are still signed in — try again.',
  'profile.showOnboardingAgain': 'Show onboarding again',

  'profile.providers.title': 'Sign-in methods',
  'profile.providers.passwordMethod': 'Email and password',
  'profile.providers.linkedAs': 'Linked as',
  'profile.providers.notLinked': 'Not linked',
  'profile.providers.link': 'Link',
  'profile.providers.unlink': 'Unlink',
  'profile.providers.unlinkConfirmTitle': 'Unlink this provider?',
  'profile.providers.unlinkConfirmBody':
    'You will no longer be able to sign in with this provider. Your account and local data stay as they are.',
  'profile.providers.unlinkConfirmYes': 'Unlink',
  'profile.providers.unlinkConfirmNo': 'Keep linked',
  'profile.providers.unlinking': 'Unlinking…',
  'profile.providers.lastMethodHint':
    'This is your last remaining sign-in method, so it cannot be unlinked.',
  'profile.providers.linkUnavailable':
    'Provider sign-in is not available yet, so linking cannot start from the app today.',
  'profile.providers.loading': 'Loading sign-in methods…',
  'profile.providers.loadError': 'Could not load your sign-in methods.',
  'profile.providers.retry': 'Retry',
  'profile.providers.google': 'Google',
  'profile.providers.facebook': 'Facebook',
  'profile.providers.apple': 'Apple',
} as const satisfies Record<string, MessageEntry>;

/** The typed key space: a missing key is a compile error at the call site. */
export type MessageKey = keyof typeof en;
