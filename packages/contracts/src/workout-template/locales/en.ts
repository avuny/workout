import type {
  WorkoutTemplateEditorCopy,
  WorkoutTemplateListCopy,
  WorkoutTemplateSaveAsTemplateCopy,
  WorkoutTemplateUpdatePromptCopy,
} from './copy';
import { translate } from '../../i18n/translate';

/** English strings; `ar.ts` carries identical keys (en/ar parity). */
export const workoutTemplatesEn: {
  list: WorkoutTemplateListCopy;
  editor: WorkoutTemplateEditorCopy;
  updatePrompt: WorkoutTemplateUpdatePromptCopy;
  saveAsTemplate: WorkoutTemplateSaveAsTemplateCopy;
} = {
  list: {
    quickStart: 'Quick start',
    myTemplates: 'My Templates',
    exampleTemplates: 'Example Templates',
    loading: 'Loading templates…',
    emptyTitle: 'No templates yet',
    emptyBody: 'Create a template once, then start workouts from it.',
    examplesEmpty: 'No example templates yet.',
    create: 'Create template',
    start: 'Start workout',
    edit: 'Edit',
    limitReached: 'Template limit reached. Upgrade to create more templates.',
    loadError: 'Templates could not be loaded from this device.',
    startError:
      'That workout could not be started. Finish or discard the workout in progress first.',
    exerciseCount: (count) =>
      translate('en', 'templates.exerciseCount', { count }),
    setCount: (count) => translate('en', 'templates.setCount', { count }),
  },
  editor: {
    titleLabel: 'Template title',
    notesLabel: 'Notes',
    save: 'Save template',
    addExercise: 'Add exercise',
    addSet: 'Add set',
    removeSet: 'Remove set',
    cancel: 'Cancel',
    removeExercise: 'Remove',
    moveUp: 'Move up',
    moveDown: 'Move down',
    restSeconds: (seconds) => `Rest ${seconds}s`,
    targetSets: (count) => translate('en', 'templates.setCount', { count }),
    targetField: {
      weightKg: 'Weight (kg)',
      reps: 'Reps',
      durationSeconds: 'Duration (seconds)',
      distanceMeters: 'Distance (metres)',
    },
    emptyExercises: 'Add an exercise to this template.',
    discardTitle: 'Discard changes?',
    discardBody: 'This template has unsaved changes.',
    keepEditing: 'Keep editing',
    discard: 'Discard',
    saveError: 'Template could not be saved on this device.',
    errors: {
      'title-required': 'Title is required.',
      'exercises-required': 'Add at least one exercise.',
      'rest-invalid': 'Rest must be a positive whole number of seconds.',
      'unknown-exercise': 'Unknown exercise.',
      'weight-invalid': 'Weight must be zero or more.',
      'reps-invalid': 'Reps must be a positive whole number.',
      'duration-invalid': 'Duration must be zero or more whole seconds.',
      'distance-invalid': 'Distance must be zero or more.',
      'target-field-not-used': 'A target does not apply to this exercise type.',
      'example-read-only': 'Example templates are read-only.',
      'template-limit':
        'Template limit reached. Upgrade to create more templates.',
      'owner-mismatch': 'This template belongs to another account.',
      'template-deleted': 'This template was deleted and cannot be edited.',
    },
  },
  updatePrompt: {
    title: (templateTitle) => `Update "${templateTitle}"?`,
    body: 'This workout differed from the template. Update the template to match?',
    update: 'Update template',
    keep: 'Keep template',
  },
  saveAsTemplate: {
    title: 'Save as template?',
    body: 'Save this workout as a template you can start again from Quick start.',
    save: 'Save template',
    dismiss: 'Not now',
    errors: {
      'workout-not-finished':
        'Finish the workout before saving it as a template.',
      'workout-deleted': 'This workout was deleted and cannot be saved.',
      'owner-mismatch': 'This workout belongs to another account.',
      'exercises-required': 'Add at least one exercise before saving.',
      'template-limit':
        'Template limit reached. Upgrade to create more templates.',
    },
  },
};
