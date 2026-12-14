import type { ExercisePickerCopy } from '../components/exercise-picker-view';
import type { MinimizedWorkoutBarCopy } from '../components/minimized-workout-bar';
import type { WorkoutCopy } from '../components/workout-view';
import type { WorkoutErrorCopy } from '../lib/error-copy';

/** English strings; `ar.ts` carries identical keys (en/ar parity). */
export const workoutsEn: {
  workout: WorkoutCopy;
  picker: ExercisePickerCopy;
  bar: MinimizedWorkoutBarCopy;
  errors: WorkoutErrorCopy;
} = {
  workout: {
    title: 'Workout',
    loading: 'Loading workout…',
    empty: 'No workout in progress.',
    start: 'Start workout',
    addExercise: 'Add exercise',
    addSet: 'Add set',
    remove: 'Remove',
    moveUp: 'Up',
    moveDown: 'Down',
    complete: 'Complete',
    completed: 'Done',
    finish: 'Finish workout',
    discard: 'Discard workout',
    discardConfirm: 'Discard this workout? This cannot be undone.',
    discardYes: 'Discard',
    discardNo: 'Keep workout',
    rest: 'Rest',
    skipRest: 'Skip rest',
    previous: 'Prev',
    weightKg: 'kg',
    weightLb: 'lb',
    reps: 'Reps',
    durationSeconds: 'Seconds',
    distanceMeters: 'Metres',
  },
  picker: {
    title: 'Add exercise',
    searchPlaceholder: 'Search exercises',
    loading: 'Loading exercises…',
    empty: 'No exercises match. Try a different search.',
    custom: 'Custom',
    close: 'Close',
  },
  bar: { inProgress: 'Workout in progress', rest: 'Rest' },
  errors: {
    'active-workout-exists': 'A workout is already in progress.',
    'workout-not-found': 'That workout could not be found on this device.',
    'exercise-not-found': 'That exercise could not be found on this device.',
    'set-not-found': 'That set could not be found on this device.',
    'set-incomplete': 'Complete the set measurements first.',
    'set-invalid': 'Those set values are not valid for this exercise.',
    'rest-invalid': 'Rest must be a positive whole number of seconds.',
    'position-invalid': 'That position is not valid.',
    'workout-not-active': 'That workout is no longer in progress.',
    'workout-not-finished': 'That workout has not been finished.',
    saveError: 'That change could not be saved on this device.',
    loadError: 'Your workout could not be loaded from this device.',
    pickerLoadError: 'Exercises could not be loaded from this device.',
    invalidWeight: 'Enter a valid weight.',
    invalidValue: 'Enter a valid value.',
    settingSaveError: 'That setting could not be saved on this device.',
    exerciseLimit: (limit) =>
      `Your plan allows ${limit} exercises per workout. Upgrade to add more.`,
  },
};
