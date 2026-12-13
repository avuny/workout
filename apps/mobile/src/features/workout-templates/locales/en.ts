import type { WorkoutTemplateEditorCopy } from '../components/template-editor-view';
import type { WorkoutTemplateListCopy } from '../components/template-list-view';

/** English strings; `ar.ts` carries identical keys (en/ar parity). */
export const workoutTemplatesEn: {
  list: WorkoutTemplateListCopy;
  editor: WorkoutTemplateEditorCopy;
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
    exerciseCount: (count) =>
      `${count} ${count === 1 ? 'exercise' : 'exercises'}`,
    setCount: (count) => `${count} ${count === 1 ? 'set' : 'sets'}`,
  },
  editor: {
    titleLabel: 'Template title',
    notesLabel: 'Notes',
    save: 'Save template',
    cancel: 'Cancel',
    removeExercise: 'Remove',
    moveUp: 'Move up',
    moveDown: 'Move down',
    restSeconds: (seconds) => `Rest ${seconds}s`,
    targetSets: (count) => `${count} ${count === 1 ? 'set' : 'sets'}`,
    emptyExercises: 'Add an exercise to this template.',
    discardTitle: 'Discard changes?',
    discardBody: 'This template has unsaved changes.',
    keepEditing: 'Keep editing',
    discard: 'Discard',
    saveError: 'Template could not be saved on this device.',
  },
};
