import type { MessageEntry } from './catalogue';

/**
 * English catalogue (#131), source of the key space.
 *
 * Onboarding, tab, auth, Profile, workout, exercises, templates,
 * history and Measure empty-state strings are extracted and wired
 * (#156, then auth, Profile, workout/exercises/templates/history and
 * app-shell adoption). The `common.*` shell defaults are extracted
 * ahead of their first container: the `components/ui` primitives take copy
 * props and never read the catalogue themselves. Log In strings
 * are the ones named in #131; that screen is Codex's and is not
 * edited here, so its keys wait for its owner. Workout, history and
 * template copy is carried across unchanged from the contracts
 * locales that already shipped it in both languages; the exercises
 * strings were inline English, so most of them fall back visibly.
 */
export const en = {
  'common.loading': 'Loading…',
  'common.errorTitle': 'Something went wrong',
  'common.retry': 'Try again',
  'common.choose': 'Choose',
  'common.close': 'Close',
  'common.showPassword': 'Show password',
  'common.hidePassword': 'Hide password',
  'common.useSavedAccount': 'Use {label}',
  'common.removeSavedAccount': 'Remove {label}',
  'common.otpDigit': 'Digit {digit} of {total}',
  'common.setFieldLabel': '{exercise} set {set} {field}',
  'common.distanceKm': '{value} km',
  'common.distanceM': '{value} m',

  'measure.emptyTitle': 'Nothing measured yet',
  'measure.emptyBody':
    'Body measures land here once the Measure slice is scoped.',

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
  'auth.forgot.resetSubtitle':
    'Enter the 6-digit code and choose a new password.',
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

  // Auth error copy (#131): the code-keyed entries are the contracts
  // `authErrorMessages` English carried across unchanged, so a raw
  // server or client English message never reaches an Arabic-locale
  // user. The client-only failures below them (network, malformed
  // response, field validation) have no shipped Arabic yet and fall
  // back to English visibly until copy is supplied.
  'auth.errors.validation':
    'Check the email, username and password and try again.',
  'auth.errors.emailAlreadyRegistered':
    'An account with this email already exists. Try signing in instead.',
  'auth.errors.usernameAlreadyTaken':
    'That username is already taken. Choose another.',
  'auth.errors.invalidCredentials': 'Email, username or password is incorrect.',
  'auth.errors.rateLimited': 'Too many attempts. Try again later.',
  'auth.errors.unauthorized': 'Sign in to continue.',
  'auth.errors.forbidden': 'You do not have permission to do that.',
  'auth.errors.otpInvalid': 'The code is incorrect. Please try again.',
  'auth.errors.otpExpired': 'This code has expired. Please request a new one.',
  'auth.errors.otpAttemptsExceeded':
    'Too many incorrect attempts. The code is no longer valid.',
  'auth.errors.otpResendTooSoon': 'Please wait before requesting a new code.',
  'auth.errors.otpRateLimited':
    'Too many codes requested. Please try again later.',
  'auth.errors.identityAlreadyLinked':
    'That provider account is already linked to an account.',
  'auth.errors.identityNotLinked':
    'That provider is not linked to your account.',
  'auth.errors.unlinkLastMethod':
    'You cannot unlink your last remaining sign-in method. Add another way to sign in first.',
  'auth.errors.providerNotConfigured': 'That provider is not available yet.',
  'auth.errors.providerTokenInvalid':
    'That provider sign-in could not be verified. Please try again.',
  'auth.errors.providerEmailUnverified':
    'That provider account does not have a verified email, so it cannot be linked.',
  'auth.errors.network':
    'Could not reach the server. Check your connection and try again.',
  'auth.errors.networkLocal':
    'Could not reach the server. You can keep using the app locally and retry later.',
  'auth.errors.requestFailed': 'Request failed. Try again.',
  'auth.errors.unexpectedResponse': 'Unexpected server response.',
  'auth.errors.validationEmail': 'Enter a valid email address.',
  'auth.errors.validationUsername':
    'Username must be 3-30 letters, numbers or underscores.',
  'auth.errors.validationPasswordShort':
    'Password must be at least 8 characters.',
  'auth.errors.validationPasswordLong':
    'Password must be at most 128 characters.',
  'auth.errors.validationCode': 'Enter the 6-digit code.',
  'auth.errors.validationCodeAndPassword':
    'Enter the 6-digit code and a new password.',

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
  'profile.signOutError':
    'Sign-out did not finish. You are still signed in — try again.',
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

  'workout.title': 'Workout',
  'workout.defaultTitle': 'Workout {date}',
  'workout.loading': 'Loading workout…',
  'workout.empty': 'No workout in progress.',
  'workout.start': 'Start workout',
  'workout.startEmpty': 'Start Empty Workout',
  'workout.addExercise': 'Add exercise',
  'workout.addSet': 'Add set',
  'workout.remove': 'Remove',
  'workout.moveUp': 'Up',
  'workout.moveDown': 'Down',
  'workout.complete': 'Complete',
  'workout.completed': 'Done',
  'workout.finish': 'Finish workout',
  'workout.discard': 'Discard workout',
  'workout.discardConfirm': 'Discard this workout? This cannot be undone.',
  'workout.discardYes': 'Discard',
  'workout.discardNo': 'Keep workout',
  'workout.rest': 'Rest',
  'workout.skipRest': 'Skip rest',
  'workout.previous': 'Prev',
  'workout.weightKg': 'kg',
  'workout.weightLb': 'lb',
  'workout.reps': 'Reps',
  'workout.durationSeconds': 'Seconds',
  'workout.distanceMeters': 'Metres',
  'workout.strip.duration': 'Duration',
  'workout.strip.volume': 'Volume',
  'workout.strip.sets': 'Sets',
  'workout.picker.title': 'Add exercise',
  'workout.picker.searchPlaceholder': 'Search exercises',
  'workout.picker.loading': 'Loading exercises…',
  'workout.picker.empty': 'No exercises match. Try a different search.',
  'workout.picker.custom': 'Custom',
  'workout.picker.close': 'Close',
  'workout.bar.inProgress': 'Workout in progress',
  'workout.bar.rest': 'Rest',
  'workout.errors.active-workout-exists': 'A workout is already in progress.',
  'workout.errors.workout-not-found':
    'That workout could not be found on this device.',
  'workout.errors.exercise-not-found':
    'That exercise could not be found on this device.',
  'workout.errors.set-not-found': 'That set could not be found on this device.',
  'workout.errors.set-incomplete': 'Complete the set measurements first.',
  'workout.errors.set-invalid':
    'Those set values are not valid for this exercise.',
  'workout.errors.rest-invalid':
    'Rest must be a positive whole number of seconds.',
  'workout.errors.position-invalid': 'That position is not valid.',
  'workout.errors.workout-not-active': 'That workout is no longer in progress.',
  'workout.errors.workout-not-finished': 'That workout has not been finished.',
  'workout.errors.saveError': 'That change could not be saved on this device.',
  'workout.errors.loadError':
    'Your workout could not be loaded from this device.',
  'workout.errors.pickerLoadError':
    'Exercises could not be loaded from this device.',
  'workout.errors.invalidWeight': 'Enter a valid weight.',
  'workout.errors.invalidValue': 'Enter a valid value.',
  'workout.errors.settingSaveError':
    'That setting could not be saved on this device.',
  'workout.errors.exerciseLimit':
    'Your plan allows {limit} exercises per workout. Upgrade to add more.',

  'history.list.title': 'History',
  'history.list.loading': 'Loading history…',
  'history.list.empty':
    'No finished workouts yet. Finish a workout and it lands here.',
  'history.list.exercises': 'exercises',
  'history.list.sets': 'sets',
  'history.list.volume': 'Volume',
  'history.detail.back': 'Back to history',
  'history.detail.titleLabel': 'Title',
  'history.detail.saveTitle': 'Save title',
  'history.detail.delete': 'Delete workout',
  'history.detail.deleteConfirm': 'Delete this workout from history?',
  'history.detail.deleteYes': 'Delete',
  'history.detail.deleteNo': 'Keep workout',
  'history.detail.completed': 'Done',
  'history.detail.weightKg': 'kg',
  'history.detail.weightLb': 'lb',
  'history.detail.reps': 'Reps',
  'history.detail.durationSeconds': 'Seconds',
  'history.detail.distanceMeters': 'Metres',
  'history.errors.loadError': 'History could not be loaded from this device.',

  'templates.list.quickStart': 'Quick start',
  'templates.list.myTemplates': 'My Templates',
  'templates.list.exampleTemplates': 'Example Templates',
  'templates.list.loading': 'Loading templates…',
  'templates.list.emptyTitle': 'No templates yet',
  'templates.list.emptyBody':
    'Create a template once, then start workouts from it.',
  'templates.list.examplesEmpty': 'No example templates yet.',
  'templates.list.create': 'Create template',
  'templates.list.start': 'Start workout',
  'templates.list.edit': 'Edit',
  'templates.list.limitReached':
    'Template limit reached. Upgrade to create more templates.',
  'templates.list.loadError': 'Templates could not be loaded from this device.',
  'templates.list.startError':
    'That workout could not be started. Finish or discard the workout in progress first.',
  'templates.editor.newTitle': 'New template',
  'templates.editor.editTitle': 'Edit template',
  'templates.editor.titleLabel': 'Template title',
  'templates.editor.notesLabel': 'Notes',
  'templates.editor.save': 'Save template',
  'templates.editor.addExercise': 'Add exercise',
  'templates.editor.addSet': 'Add set',
  'templates.editor.removeSet': 'Remove set',
  'templates.editor.cancel': 'Cancel',
  'templates.editor.removeExercise': 'Remove',
  'templates.editor.moveUp': 'Move up',
  'templates.editor.moveDown': 'Move down',
  'templates.editor.targetField.weightKg': 'Weight (kg)',
  'templates.editor.targetField.reps': 'Reps',
  'templates.editor.targetField.durationSeconds': 'Duration (seconds)',
  'templates.editor.targetField.distanceMeters': 'Distance (metres)',
  'templates.editor.emptyExercises': 'Add an exercise to this template.',
  'templates.editor.discardTitle': 'Discard changes?',
  'templates.editor.discardBody': 'This template has unsaved changes.',
  'templates.editor.keepEditing': 'Keep editing',
  'templates.editor.discard': 'Discard',
  'templates.editor.saveError': 'Template could not be saved on this device.',
  'templates.editor.errors.title-required': 'Title is required.',
  'templates.editor.errors.exercises-required': 'Add at least one exercise.',
  'templates.editor.errors.rest-invalid':
    'Rest must be a positive whole number of seconds.',
  'templates.editor.errors.unknown-exercise': 'Unknown exercise.',
  'templates.editor.errors.weight-invalid': 'Weight must be zero or more.',
  'templates.editor.errors.reps-invalid':
    'Reps must be a positive whole number.',
  'templates.editor.errors.duration-invalid':
    'Duration must be zero or more whole seconds.',
  'templates.editor.errors.distance-invalid': 'Distance must be zero or more.',
  'templates.editor.errors.target-field-not-used':
    'A target does not apply to this exercise type.',
  'templates.editor.errors.example-read-only':
    'Example templates are read-only.',
  'templates.editor.errors.template-limit':
    'Template limit reached. Upgrade to create more templates.',
  'templates.editor.errors.owner-mismatch':
    'This template belongs to another account.',
  'templates.editor.errors.template-deleted':
    'This template was deleted and cannot be edited.',
  'templates.editor.restSeconds': 'Rest {seconds}s',
  'templates.editor.exerciseFallback': 'Exercise',
  'templates.updatePrompt.title': 'Update "{title}"?',
  'templates.updatePrompt.body':
    'This workout differed from the template. Update the template to match?',
  'templates.updatePrompt.update': 'Update template',
  'templates.updatePrompt.keep': 'Keep template',
  // Generated default title when a finished workout with no title is
  // saved as a template; English-first, Arabic copy not yet supplied
  // (named fallback, #131).
  'templates.defaultTitle': 'Workout template',
  'templates.saveAsTemplate.title': 'Save as template?',
  'templates.saveAsTemplate.body':
    'Save this workout as a template you can start again from Quick start.',
  'templates.saveAsTemplate.save': 'Save template',
  'templates.saveAsTemplate.dismiss': 'Not now',
  'templates.saveAsTemplate.errors.workout-not-finished':
    'Finish the workout before saving it as a template.',
  'templates.saveAsTemplate.errors.workout-deleted':
    'This workout was deleted and cannot be saved.',
  'templates.saveAsTemplate.errors.owner-mismatch':
    'This workout belongs to another account.',
  'templates.saveAsTemplate.errors.exercises-required':
    'Add at least one exercise before saving.',
  'templates.saveAsTemplate.errors.template-limit':
    'Template limit reached. Upgrade to create more templates.',

  'exercises.title': 'Exercises',
  'exercises.searchPlaceholder': 'Search exercises',
  'exercises.alphabetical': 'Alphabetical',
  'exercises.recent': 'Recent',
  'exercises.allEquipment': 'All equipment',
  'exercises.allMuscles': 'All muscles',
  'exercises.loading': 'Loading exercises…',
  'exercises.empty': 'No exercises match. Try a different search or filter.',
  'exercises.custom': 'Custom',
  'exercises.create': 'New custom exercise',
  'exercises.loadError': 'Exercises could not be loaded from this device.',
  'exercises.saveError': 'Exercise could not be saved on this device.',
  'exercises.detail.back': 'Back to exercises',
  'exercises.detail.noImage': 'No image available offline',
  'exercises.form.namePlaceholder': 'Name',
  'exercises.equipment': 'Equipment',
  'exercises.primaryMuscle': 'Primary muscle',
  'exercises.secondaryMuscles': 'Secondary muscles',
  'exercises.type': 'Type',
  'exercises.save': 'Save',
  'exercises.cancel': 'Cancel',
  'exercises.upgrade.title': 'Custom exercise limit reached',
  'exercises.upgrade.body':
    'Your plan allows {cap} custom exercises. Upgrade to create more. Your existing custom exercises stay available.',
  'exercises.enum.none': 'None',
  'exercises.enum.barbell': 'Barbell',
  'exercises.enum.dumbbell': 'Dumbbell',
  'exercises.enum.kettlebell': 'Kettlebell',
  'exercises.enum.machine': 'Machine',
  'exercises.enum.plate': 'Plate',
  'exercises.enum.resistance-band': 'Resistance band',
  'exercises.enum.suspension-band': 'Suspension band',
  'exercises.enum.other': 'Other',
  'exercises.enum.abdominals': 'Abdominals',
  'exercises.enum.abductors': 'Abductors',
  'exercises.enum.adductors': 'Adductors',
  'exercises.enum.biceps': 'Biceps',
  'exercises.enum.calves': 'Calves',
  'exercises.enum.cardio': 'Cardio',
  'exercises.enum.chest': 'Chest',
  'exercises.enum.forearms': 'Forearms',
  'exercises.enum.full-body': 'Full body',
  'exercises.enum.glutes': 'Glutes',
  'exercises.enum.hamstrings': 'Hamstrings',
  'exercises.enum.lats': 'Lats',
  'exercises.enum.lower-back': 'Lower back',
  'exercises.enum.neck': 'Neck',
  'exercises.enum.quadriceps': 'Quadriceps',
  'exercises.enum.shoulders': 'Shoulders',
  'exercises.enum.traps': 'Traps',
  'exercises.enum.triceps': 'Triceps',
  'exercises.enum.upper-back': 'Upper back',
  'exercises.enum.weight-reps': 'Weight reps',
  'exercises.enum.bodyweight-reps': 'Bodyweight reps',
  'exercises.enum.weighted-bodyweight': 'Weighted bodyweight',
  'exercises.enum.assisted-bodyweight': 'Assisted bodyweight',
  'exercises.enum.duration': 'Duration',
  'exercises.enum.duration-weight': 'Duration weight',
  'exercises.enum.distance-duration': 'Distance duration',
  'exercises.enum.weight-distance': 'Weight distance',

  'settings.title': 'Settings',
  'settings.back': 'Back',
  'settings.preferences': 'Preferences',
  'settings.language': 'Language',
  'settings.units': 'Units',
  'settings.theme': 'Theme',
  'settings.gettingStarted': 'Getting Started Guide',
  'settings.value.system': 'Use OS setting',
  'settings.language.title': 'Language',
  'settings.units.title': 'Select Units',
  'settings.units.weight': 'Weight',
  'settings.theme.title': 'Theme',
  'settings.theme.system': 'Use OS Setting',
  'settings.theme.dark': 'Dark',
  'settings.theme.light': 'Light',
} as const satisfies Record<string, MessageEntry>;

/** The typed key space: a missing key is a compile error at the call site. */
export type MessageKey = keyof typeof en;
