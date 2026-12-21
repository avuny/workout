import type {
  ExercisePickerCopy,
  HistoryDetailCopy,
  HistoryListCopy,
  MinimizedWorkoutBarCopy,
  WorkoutCopy,
  WorkoutErrorCopy,
  WorkoutTemplateEditorCopy,
  WorkoutTemplateListCopy,
  WorkoutTemplateSaveAsTemplateCopy,
  WorkoutTemplateUpdatePromptCopy,
} from '@avuny/workout-contracts';

import { en, type MessageKey } from './catalogue-en';
import type { Translator } from './translate';

/**
 * Screen copy built from the string catalogue (#131).
 *
 * The pure views still take copy objects typed by the contracts copy
 * shapes; what changed is where the strings resolve. Containers used
 * to pick a whole contracts locale object by `locale === 'ar'`; now
 * every string goes through `t()`, so a key with no Arabic entry
 * falls back to English visibly (`fallbackKeys`) instead of the
 * screen silently being English, and the typed key space makes a
 * missing key a compile error. The contracts locales stay as the
 * shipped-copy record the catalogue was carried across from.
 *
 * Containers import this module (and `translate`) directly, not the
 * i18n barrel: the barrel also exports the DB-backed LocaleProvider,
 * and pulling expo-sqlite into a container breaks its unit suite.
 */
export interface WorkoutScreenCopy {
  workout: WorkoutCopy & {
    setFieldLabel: (exercise: string, set: number, field: string) => string;
    defaultTitle: (date: string) => string;
  };
  picker: ExercisePickerCopy;
  bar: MinimizedWorkoutBarCopy & { defaultTitle: (date: string) => string };
  errors: WorkoutErrorCopy;
}

/**
 * Settings copy (#246). App-local rather than a contracts shape: the
 * settings screen is a device-level surface with no shared module and
 * no server surface, so nothing else consumes these strings.
 */
export interface SettingsCopy {
  title: string;
  back: string;
  preferences: string;
  language: string;
  units: string;
  theme: string;
  gettingStarted: string;
  systemValue: string;
  languageTitle: string;
  unitsTitle: string;
  unitsWeight: string;
  themeTitle: string;
  themeSystem: string;
  themeDark: string;
  themeLight: string;
}

export function settingsCopy(t: Translator): SettingsCopy {
  return {
    title: t('settings.title'),
    back: t('settings.back'),
    preferences: t('settings.preferences'),
    language: t('settings.language'),
    units: t('settings.units'),
    theme: t('settings.theme'),
    gettingStarted: t('settings.gettingStarted'),
    systemValue: t('settings.value.system'),
    languageTitle: t('settings.language.title'),
    unitsTitle: t('settings.units.title'),
    unitsWeight: t('settings.units.weight'),
    themeTitle: t('settings.theme.title'),
    themeSystem: t('settings.theme.system'),
    themeDark: t('settings.theme.dark'),
    themeLight: t('settings.theme.light'),
  };
}

export function workoutCopy(t: Translator): WorkoutScreenCopy {
  return {
    workout: {
      title: t('workout.title'),
      loading: t('workout.loading'),
      empty: t('workout.empty'),
      start: t('workout.start'),
      startEmpty: t('workout.startEmpty'),
      addExercise: t('workout.addExercise'),
      addSet: t('workout.addSet'),
      remove: t('workout.remove'),
      moveUp: t('workout.moveUp'),
      moveDown: t('workout.moveDown'),
      complete: t('workout.complete'),
      completed: t('workout.completed'),
      finish: t('workout.finish'),
      discard: t('workout.discard'),
      discardConfirm: t('workout.discardConfirm'),
      discardYes: t('workout.discardYes'),
      discardNo: t('workout.discardNo'),
      rest: t('workout.rest'),
      skipRest: t('workout.skipRest'),
      previous: t('workout.previous'),
      weightKg: t('workout.weightKg'),
      weightLb: t('workout.weightLb'),
      reps: t('workout.reps'),
      durationSeconds: t('workout.durationSeconds'),
      distanceMeters: t('workout.distanceMeters'),
      strip: {
        duration: t('workout.strip.duration'),
        volume: t('workout.strip.volume'),
        sets: t('workout.strip.sets'),
      },
      setFieldLabel: (exercise, set, field) =>
        t('common.setFieldLabel', { exercise, set, field }),
      defaultTitle: (date) => t('workout.defaultTitle', { date }),
    },
    picker: {
      title: t('workout.picker.title'),
      searchPlaceholder: t('workout.picker.searchPlaceholder'),
      loading: t('workout.picker.loading'),
      empty: t('workout.picker.empty'),
      custom: t('workout.picker.custom'),
      close: t('workout.picker.close'),
    },
    bar: {
      inProgress: t('workout.bar.inProgress'),
      rest: t('workout.bar.rest'),
      defaultTitle: (date) => t('workout.defaultTitle', { date }),
    },
    errors: {
      'active-workout-exists': t('workout.errors.active-workout-exists'),
      'workout-not-found': t('workout.errors.workout-not-found'),
      'exercise-not-found': t('workout.errors.exercise-not-found'),
      'set-not-found': t('workout.errors.set-not-found'),
      'set-incomplete': t('workout.errors.set-incomplete'),
      'set-invalid': t('workout.errors.set-invalid'),
      'rest-invalid': t('workout.errors.rest-invalid'),
      'position-invalid': t('workout.errors.position-invalid'),
      'workout-not-active': t('workout.errors.workout-not-active'),
      'workout-not-finished': t('workout.errors.workout-not-finished'),
      saveError: t('workout.errors.saveError'),
      loadError: t('workout.errors.loadError'),
      pickerLoadError: t('workout.errors.pickerLoadError'),
      invalidWeight: t('workout.errors.invalidWeight'),
      invalidValue: t('workout.errors.invalidValue'),
      settingSaveError: t('workout.errors.settingSaveError'),
      exerciseLimit: (limit) => t('workout.errors.exerciseLimit', { limit }),
    },
  };
}

export interface HistoryScreenCopy {
  list: HistoryListCopy & { weightKg: string; weightLb: string };
  detail: HistoryDetailCopy & {
    setFieldLabel: (exercise: string, set: number, field: string) => string;
  };
  errors: { loadError: string };
}

export function historyCopy(t: Translator): HistoryScreenCopy {
  return {
    list: {
      title: t('history.list.title'),
      loading: t('history.list.loading'),
      empty: t('history.list.empty'),
      exercises: t('history.list.exercises'),
      sets: t('history.list.sets'),
      volume: t('history.list.volume'),
      weightKg: t('history.detail.weightKg'),
      weightLb: t('history.detail.weightLb'),
    },
    detail: {
      back: t('history.detail.back'),
      titleLabel: t('history.detail.titleLabel'),
      saveTitle: t('history.detail.saveTitle'),
      delete: t('history.detail.delete'),
      deleteConfirm: t('history.detail.deleteConfirm'),
      deleteYes: t('history.detail.deleteYes'),
      deleteNo: t('history.detail.deleteNo'),
      completed: t('history.detail.completed'),
      weightKg: t('history.detail.weightKg'),
      weightLb: t('history.detail.weightLb'),
      reps: t('history.detail.reps'),
      durationSeconds: t('history.detail.durationSeconds'),
      distanceMeters: t('history.detail.distanceMeters'),
      setFieldLabel: (exercise, set, field) =>
        t('common.setFieldLabel', { exercise, set, field }),
    },
    errors: {
      loadError: t('history.errors.loadError'),
    },
  };
}

export interface TemplatesScreenCopy {
  list: WorkoutTemplateListCopy & {
    exerciseFallback: string;
    defaultTitle: string;
  };
  editor: WorkoutTemplateEditorCopy & {
    exerciseFallback: string;
    newTitle: string;
    editTitle: string;
  };
  updatePrompt: WorkoutTemplateUpdatePromptCopy;
  saveAsTemplate: WorkoutTemplateSaveAsTemplateCopy & { defaultTitle: string };
}

export function templatesCopy(t: Translator): TemplatesScreenCopy {
  return {
    list: {
      quickStart: t('templates.list.quickStart'),
      myTemplates: t('templates.list.myTemplates'),
      exampleTemplates: t('templates.list.exampleTemplates'),
      loading: t('templates.list.loading'),
      emptyTitle: t('templates.list.emptyTitle'),
      emptyBody: t('templates.list.emptyBody'),
      examplesEmpty: t('templates.list.examplesEmpty'),
      create: t('templates.list.create'),
      start: t('templates.list.start'),
      edit: t('templates.list.edit'),
      limitReached: t('templates.list.limitReached'),
      loadError: t('templates.list.loadError'),
      startError: t('templates.list.startError'),
      exerciseFallback: t('templates.editor.exerciseFallback'),
      defaultTitle: t('templates.defaultTitle'),
      exerciseCount: (count) => t('templates.exerciseCount', { count }),
      setCount: (count) => t('templates.setCount', { count }),
    },
    editor: {
      newTitle: t('templates.editor.newTitle'),
      editTitle: t('templates.editor.editTitle'),
      titleLabel: t('templates.editor.titleLabel'),
      notesLabel: t('templates.editor.notesLabel'),
      save: t('templates.editor.save'),
      addExercise: t('templates.editor.addExercise'),
      addSet: t('templates.editor.addSet'),
      removeSet: t('templates.editor.removeSet'),
      cancel: t('templates.editor.cancel'),
      removeExercise: t('templates.editor.removeExercise'),
      moveUp: t('templates.editor.moveUp'),
      moveDown: t('templates.editor.moveDown'),
      emptyExercises: t('templates.editor.emptyExercises'),
      discardTitle: t('templates.editor.discardTitle'),
      discardBody: t('templates.editor.discardBody'),
      keepEditing: t('templates.editor.keepEditing'),
      discard: t('templates.editor.discard'),
      saveError: t('templates.editor.saveError'),
      exerciseFallback: t('templates.editor.exerciseFallback'),
      restSeconds: (seconds) => t('templates.editor.restSeconds', { seconds }),
      targetSets: (count) => t('templates.setCount', { count }),
      targetField: {
        weightKg: t('templates.editor.targetField.weightKg'),
        reps: t('templates.editor.targetField.reps'),
        durationSeconds: t('templates.editor.targetField.durationSeconds'),
        distanceMeters: t('templates.editor.targetField.distanceMeters'),
      },
      errors: {
        'title-required': t('templates.editor.errors.title-required'),
        'exercises-required': t('templates.editor.errors.exercises-required'),
        'rest-invalid': t('templates.editor.errors.rest-invalid'),
        'unknown-exercise': t('templates.editor.errors.unknown-exercise'),
        'weight-invalid': t('templates.editor.errors.weight-invalid'),
        'reps-invalid': t('templates.editor.errors.reps-invalid'),
        'duration-invalid': t('templates.editor.errors.duration-invalid'),
        'distance-invalid': t('templates.editor.errors.distance-invalid'),
        'target-field-not-used': t(
          'templates.editor.errors.target-field-not-used',
        ),
        'example-read-only': t('templates.editor.errors.example-read-only'),
        'template-limit': t('templates.editor.errors.template-limit'),
        'owner-mismatch': t('templates.editor.errors.owner-mismatch'),
        'template-deleted': t('templates.editor.errors.template-deleted'),
      },
    },
    updatePrompt: {
      title: (title) => t('templates.updatePrompt.title', { title }),
      body: t('templates.updatePrompt.body'),
      update: t('templates.updatePrompt.update'),
      keep: t('templates.updatePrompt.keep'),
    },
    saveAsTemplate: {
      // Stored title stays stable in every locale (#214 ruling):
      // the localised default is substituted at render, so creation
      // always stores the English source value.
      defaultTitle: en['templates.defaultTitle'],
      title: t('templates.saveAsTemplate.title'),
      body: t('templates.saveAsTemplate.body'),
      save: t('templates.saveAsTemplate.save'),
      dismiss: t('templates.saveAsTemplate.dismiss'),
      errors: {
        'workout-not-finished': t(
          'templates.saveAsTemplate.errors.workout-not-finished',
        ),
        'workout-deleted': t('templates.saveAsTemplate.errors.workout-deleted'),
        'owner-mismatch': t('templates.saveAsTemplate.errors.owner-mismatch'),
        'exercises-required': t(
          'templates.saveAsTemplate.errors.exercises-required',
        ),
        'template-limit': t('templates.saveAsTemplate.errors.template-limit'),
      },
    },
  };
}

/**
 * Exercises copy was inline English in the container, so most of it
 * has no Arabic entry yet and falls back visibly; the entries that do
 * resolve in Arabic are the shipped strings for the identical English
 * (tab title, picker search/loading/custom, picker load error) plus
 * the contracts upgrade prompt.
 */
export interface ExercisesScreenCopy {
  list: {
    title: string;
    searchPlaceholder: string;
    alphabetical: string;
    recent: string;
    allEquipment: string;
    allMuscles: string;
    loading: string;
    empty: string;
    custom: string;
    create: string;
    enumLabels: Record<string, string>;
  };
  detail: {
    back: string;
    equipment: string;
    primaryMuscle: string;
    secondaryMuscles: string;
    type: string;
    noImage: string;
    custom: string;
    enumLabels: Record<string, string>;
  };
  form: {
    title: string;
    namePlaceholder: string;
    equipment: string;
    primaryMuscle: string;
    secondaryMuscles: string;
    type: string;
    save: string;
    cancel: string;
    enumLabels: Record<string, string>;
  };
  loadError: string;
  /** Shown in the form when the local write fails (#225). */
  saveError: string;
  upgrade: { title: string; body: (cap: number) => string };
}

export function exercisesCopy(t: Translator): ExercisesScreenCopy {
  // Equipment / muscle / exercise-type option labels, keyed by the
  // contracts enum value. No Arabic has shipped for them, so they
  // fall back to the English label visibly.
  const enumLabels: Record<string, string> = {
    none: t('exercises.enum.none'),
    barbell: t('exercises.enum.barbell'),
    dumbbell: t('exercises.enum.dumbbell'),
    kettlebell: t('exercises.enum.kettlebell'),
    machine: t('exercises.enum.machine'),
    plate: t('exercises.enum.plate'),
    'resistance-band': t('exercises.enum.resistance-band'),
    'suspension-band': t('exercises.enum.suspension-band'),
    other: t('exercises.enum.other'),
    abdominals: t('exercises.enum.abdominals'),
    abductors: t('exercises.enum.abductors'),
    adductors: t('exercises.enum.adductors'),
    biceps: t('exercises.enum.biceps'),
    calves: t('exercises.enum.calves'),
    cardio: t('exercises.enum.cardio'),
    chest: t('exercises.enum.chest'),
    forearms: t('exercises.enum.forearms'),
    'full-body': t('exercises.enum.full-body'),
    glutes: t('exercises.enum.glutes'),
    hamstrings: t('exercises.enum.hamstrings'),
    lats: t('exercises.enum.lats'),
    'lower-back': t('exercises.enum.lower-back'),
    neck: t('exercises.enum.neck'),
    quadriceps: t('exercises.enum.quadriceps'),
    shoulders: t('exercises.enum.shoulders'),
    traps: t('exercises.enum.traps'),
    triceps: t('exercises.enum.triceps'),
    'upper-back': t('exercises.enum.upper-back'),
    'weight-reps': t('exercises.enum.weight-reps'),
    'bodyweight-reps': t('exercises.enum.bodyweight-reps'),
    'weighted-bodyweight': t('exercises.enum.weighted-bodyweight'),
    'assisted-bodyweight': t('exercises.enum.assisted-bodyweight'),
    duration: t('exercises.enum.duration'),
    'duration-weight': t('exercises.enum.duration-weight'),
    'distance-duration': t('exercises.enum.distance-duration'),
    'weight-distance': t('exercises.enum.weight-distance'),
  };
  return {
    list: {
      title: t('exercises.title'),
      searchPlaceholder: t('exercises.searchPlaceholder'),
      alphabetical: t('exercises.alphabetical'),
      recent: t('exercises.recent'),
      allEquipment: t('exercises.allEquipment'),
      allMuscles: t('exercises.allMuscles'),
      loading: t('exercises.loading'),
      empty: t('exercises.empty'),
      custom: t('exercises.custom'),
      create: t('exercises.create'),
      enumLabels,
    },
    detail: {
      back: t('exercises.detail.back'),
      equipment: t('exercises.equipment'),
      primaryMuscle: t('exercises.primaryMuscle'),
      secondaryMuscles: t('exercises.secondaryMuscles'),
      type: t('exercises.type'),
      noImage: t('exercises.detail.noImage'),
      custom: t('exercises.custom'),
      enumLabels,
    },
    form: {
      title: t('exercises.create'),
      namePlaceholder: t('exercises.form.namePlaceholder'),
      equipment: t('exercises.equipment'),
      primaryMuscle: t('exercises.primaryMuscle'),
      secondaryMuscles: t('exercises.secondaryMuscles'),
      type: t('exercises.type'),
      save: t('exercises.save'),
      cancel: t('exercises.cancel'),
      enumLabels,
    },
    loadError: t('exercises.loadError'),
    saveError: t('exercises.saveError'),
    upgrade: {
      title: t('exercises.upgrade.title'),
      body: (cap) => t('exercises.upgrade.body', { cap }),
    },
  };
}

/**
 * Auth failure copy (#131). The api layer returns a stable code plus an
 * English message; screens used to render that message verbatim, so an
 * Arabic-locale user read English on every auth failure (the client
 * sends no Accept-Language, so the server message is English too).
 * The code selects the catalogue entry — the contracts
 * `authErrorMessages` copy carried across in both languages — and the
 * message is only consulted to tell apart the client-only failures
 * that share a code (the two network wordings, the field-validation
 * strings, a malformed response). An unrecognised code or message
 * resolves to the generic request-failed entry, never to the raw
 * English. Log In still renders its own message; its owner can adopt
 * this helper, and `auth.errors.invalidCredentials` waits for it.
 */
type AuthErrorKey =
  | Extract<MessageKey, `auth.errors.${string}`>
  | 'auth.forgot.enterEmailOrUsername';

const AUTH_ERROR_KEYS: Record<string, AuthErrorKey> = {
  VALIDATION: 'auth.errors.validation',
  EMAIL_ALREADY_REGISTERED: 'auth.errors.emailAlreadyRegistered',
  USERNAME_ALREADY_TAKEN: 'auth.errors.usernameAlreadyTaken',
  INVALID_CREDENTIALS: 'auth.errors.invalidCredentials',
  RATE_LIMITED: 'auth.errors.rateLimited',
  UNAUTHORIZED: 'auth.errors.unauthorized',
  FORBIDDEN: 'auth.errors.forbidden',
  OTP_INVALID: 'auth.errors.otpInvalid',
  OTP_EXPIRED: 'auth.errors.otpExpired',
  OTP_ATTEMPTS_EXCEEDED: 'auth.errors.otpAttemptsExceeded',
  OTP_RESEND_TOO_SOON: 'auth.errors.otpResendTooSoon',
  OTP_RATE_LIMITED: 'auth.errors.otpRateLimited',
  IDENTITY_ALREADY_LINKED: 'auth.errors.identityAlreadyLinked',
  IDENTITY_NOT_LINKED: 'auth.errors.identityNotLinked',
  UNLINK_LAST_METHOD: 'auth.errors.unlinkLastMethod',
  PROVIDER_NOT_CONFIGURED: 'auth.errors.providerNotConfigured',
  PROVIDER_TOKEN_INVALID: 'auth.errors.providerTokenInvalid',
  PROVIDER_EMAIL_UNVERIFIED: 'auth.errors.providerEmailUnverified',
  NETWORK: 'auth.errors.network',
  UNKNOWN: 'auth.errors.requestFailed',
};

const AUTH_ERROR_MESSAGE_KEYS: Record<string, AuthErrorKey> = {
  'Could not reach the server. You can keep using the app locally and retry later.':
    'auth.errors.networkLocal',
  'Unexpected server response.': 'auth.errors.unexpectedResponse',
  'Enter your email or username.': 'auth.forgot.enterEmailOrUsername',
  'Enter a valid email address.': 'auth.errors.validationEmail',
  'Username must be 3-30 letters, numbers or underscores.':
    'auth.errors.validationUsername',
  'Password must be at least 8 characters.':
    'auth.errors.validationPasswordShort',
  'Password must be at most 128 characters.':
    'auth.errors.validationPasswordLong',
  'Enter the 6-digit code.': 'auth.errors.validationCode',
  'Enter the 6-digit code and a new password.':
    'auth.errors.validationCodeAndPassword',
};

export function authErrorMessage(
  t: Translator,
  result: { code: string; message: string },
): string {
  const byMessage =
    result.code === 'NETWORK' ||
    result.code === 'UNKNOWN' ||
    result.code === 'VALIDATION'
      ? AUTH_ERROR_MESSAGE_KEYS[result.message]
      : undefined;
  return t(
    byMessage ?? AUTH_ERROR_KEYS[result.code] ?? 'auth.errors.requestFailed',
  );
}
