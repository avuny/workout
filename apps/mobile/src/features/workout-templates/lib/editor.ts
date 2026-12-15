import type {
  ExerciseType,
  WorkoutTemplate,
  WorkoutTemplateDraft,
} from '../types';
import type { WorkoutTemplateRepository } from './repository';
import {
  canCreateWorkoutTemplate,
  draftToWorkoutTemplate,
  isWorkoutTemplateDraftDirty,
  validateWorkoutTemplateDraft,
  type WorkoutTemplateValidationErrorCode,
} from './template';

/**
 * Editor container logic (spec R1): validate, enforce the
 * `max-templates` entitlement on new templates only, and persist to
 * the local repository. Example templates are read-only (R4) and are
 * refused here as well as in the repository, so the editor can show
 * the reason instead of failing on save. Local DB only, no network.
 */
/** Error codes only; the screen maps them to localised copy (en/ar). */
export type WorkoutTemplateEditorErrorCode =
  | WorkoutTemplateValidationErrorCode
  | 'example-read-only'
  | 'template-limit'
  | 'owner-mismatch'
  | 'template-deleted';

export type SaveWorkoutTemplateDraftResult =
  | { ok: true; template: WorkoutTemplate }
  | { ok: false; errors: WorkoutTemplateEditorErrorCode[] };

export async function saveWorkoutTemplateDraft(input: {
  draft: WorkoutTemplateDraft;
  existing?: WorkoutTemplate;
  repository: WorkoutTemplateRepository;
  ownerUserId: string | null;
  exerciseTypesById: Readonly<Record<string, ExerciseType>>;
  limits?: Readonly<Partial<Record<string, number | null>>>;
  newId: () => string;
  now: string;
}): Promise<SaveWorkoutTemplateDraftResult> {
  if (input.existing?.isExample) {
    return { ok: false, errors: ['example-read-only'] };
  }
  if (input.existing && input.existing.deletedAt !== null) {
    return { ok: false, errors: ['template-deleted'] };
  }
  if (input.existing && input.existing.ownerUserId !== input.ownerUserId) {
    return { ok: false, errors: ['owner-mismatch'] };
  }
  const errors = validateWorkoutTemplateDraft(
    input.draft,
    input.exerciseTypesById,
  );
  if (errors.length > 0) {
    return { ok: false, errors: errors.map((error) => error.code) };
  }
  if (!input.existing) {
    const count = await input.repository.count(input.ownerUserId);
    if (!canCreateWorkoutTemplate(count, input.limits).allowed) {
      return { ok: false, errors: ['template-limit'] };
    }
  }
  const template = draftToWorkoutTemplate(
    input.draft,
    { newId: input.newId, now: input.now, ownerUserId: input.ownerUserId },
    input.existing,
  );
  return { ok: true, template: await input.repository.save(template) };
}

/** Unsaved-changes confirm on cancel (R1): close only when clean. */
export function cancelWorkoutTemplateEditor(
  original: WorkoutTemplateDraft,
  draft: WorkoutTemplateDraft,
): 'close' | 'confirm-discard' {
  return isWorkoutTemplateDraftDirty(original, draft)
    ? 'confirm-discard'
    : 'close';
}
