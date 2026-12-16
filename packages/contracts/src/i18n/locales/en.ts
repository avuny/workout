import type { MessageEntry } from '../catalogue';

/**
 * English catalogue (#131), the source of the key space.
 *
 * Strings are extracted here from the components that rendered them inline.
 * Auth keys are present ahead of the auth screens adopting them, because
 * those screens are owned by other slices tonight (Sign Up, Forgot Password
 * and Verify Email in open PRs, Log In with Codex); the extraction is done so
 * adoption is a call-site change, not a second extraction pass.
 *
 * Plural entries carry `{count}` and interpolation entries carry named
 * placeholders; both are typed at the call site from these literals.
 */
export const en = {
  'common.loading': 'Loading…',
  'common.choose': 'Choose',
  'common.close': 'Close',
  'common.somethingWentWrong': 'Something went wrong',
  'common.tryAgain': 'Try again',
  'common.digitOf': 'Digit {digit} of {total}',
  'common.useLabel': 'Use {label}',
  'common.removeLabel': 'Remove {label}',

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

  'empty.history.title': 'No workouts yet',
  'empty.history.body': 'Finish a workout and it shows up here, newest first.',
  'empty.workout.title': 'Nothing in progress',
  'empty.workout.body':
    'Start from Quick start. Your templates will live here too.',
  'empty.measure.title': 'Nothing measured yet',
  'empty.measure.body':
    'Body measures land here once the Measure slice is scoped.',

  'templates.exerciseCount': {
    one: '{count} exercise',
    other: '{count} exercises',
  },
  'templates.setCount': {
    one: '{count} set',
    other: '{count} sets',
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
  'auth.signIn.signingIn': 'Signing in…',
  'auth.signIn.orContinueWith': 'Or continue with',
  'auth.signIn.google': 'Google',
  'auth.signIn.apple': 'Apple',
  'auth.signIn.continueWithoutAccount': 'Continue Without an Account',

  'auth.signUp.createAccount': 'Create account',
  'auth.signUp.email': 'Email',
  'auth.signUp.username': 'Username',
  'auth.signUp.password': 'Password',
  'auth.signUp.passwordPlaceholder': 'Password (at least 8 characters)',
  'auth.signUp.signUp': 'Sign up',
  'auth.signUp.creating': 'Creating…',

  'auth.forgot.title': 'Forgot Your Password?',
  'auth.forgot.subtitle':
    'Enter your email or username and we will send a 6-digit reset code.',
  'auth.forgot.backToSignIn': 'Back to Sign In',
  'auth.forgot.emailOrUsername': 'Email or Username',
  'auth.forgot.sendResetCode': 'Send Reset Code',
  'auth.forgot.enterEmailOrUsername': 'Enter your email or username.',
  'auth.forgot.codeSent': 'We sent a 6-digit code to your email.',
  'auth.forgot.deliveryNotConfigured':
    'Email delivery is not configured yet, so no code was sent. If you have a code, enter it below.',
  'auth.forgot.codeOnItsWay':
    'If an account matches that email or username, a code is on its way.',
  'auth.forgot.resetTitle': 'Reset Password',
  'auth.forgot.resetSubtitle':
    'Enter the 6-digit code and choose a new password.',
  'auth.forgot.newPassword': 'New Password',
  'auth.forgot.minimumCharacters': 'Minimum 8 characters',
  'auth.forgot.confirmNewPassword': 'Confirm New Password',
  'auth.forgot.resetPassword': 'Reset Password',
  'auth.forgot.requestAnotherCode': 'Request Another Code',
  'auth.forgot.passwordsDoNotMatch': 'Passwords do not match.',
  'auth.forgot.codeDidNotWork':
    'That code did not work. Request a new code and try again.',

  'auth.verify.title': 'Verify Your Email',
  'auth.verify.codeSentTo': 'We sent a 6-digit verification code to {email}',
  'auth.verify.yourEmail': 'your email',
  'auth.verify.deliveryNotConfigured':
    'Email delivery is not configured yet, so no code was sent. You can verify later from Profile.',
  'auth.verify.verified': 'Email verified.',
  'auth.verify.verify': 'Verify',
  'auth.verify.verifying': 'Verifying…',
  'auth.verify.resendCode': 'Resend Code',
  'auth.verify.resendCodeIn': 'Resend Code ({countdown})',
  'auth.verify.continueToApp': 'Continue to App',
} as const satisfies Record<string, MessageEntry>;

/** The typed key space: a missing key is a compile error at the call site. */
export type MessageKey = keyof typeof en;
