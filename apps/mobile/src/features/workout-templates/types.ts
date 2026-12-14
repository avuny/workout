import type { Exercise } from '@avuny/workout-contracts';

/**
 * Feature types re-export contract types (books web pattern).
 * The template and workout contracts land in packages/contracts once the
 * shared edits named on issue #18 are unblocked; until then the template
 * and workout shapes below mirror the exact shapes posted on #18 by
 * agent-020 (workout) and agent-021 (templates), and this file will
 * re-export the contract types instead of restating them.
 */
export type { Exercise };
export type ExerciseType = Exercise['exerciseType'];

export interface SyncColumns {
  id: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

/** Target values, canonical metric storage. No completedAt: that is workout-only. */
export interface WorkoutTemplateSet extends SyncColumns {
  templateExerciseId: string;
  position: number;
  weightKg: number | null;
  reps: number | null;
  durationSeconds: number | null;
  distanceMeters: number | null;
}

export interface WorkoutTemplateExercise extends SyncColumns {
  templateId: string;
  exerciseId: string;
  position: number;
  restSeconds: number;
  notes: string | null;
  sets: WorkoutTemplateSet[];
}

export interface WorkoutTemplate extends SyncColumns {
  ownerUserId: string | null;
  /** Seeded example template: startable by anyone, read-only, never
   * counted toward the `max-templates` entitlement limit. */
  isExample: boolean;
  title: string;
  notes: string | null;
  exercises: WorkoutTemplateExercise[];
}

/** Editable template shape before persistence assigns sync columns to children. */
export interface WorkoutTemplateDraftSet {
  /** Existing child identity when editing; absent for a new set. */
  id?: string;
  weightKg: number | null;
  reps: number | null;
  durationSeconds: number | null;
  distanceMeters: number | null;
}

export interface WorkoutTemplateDraftExercise {
  /** Existing child identity when editing; absent for a new exercise. */
  id?: string;
  exerciseId: string;
  restSeconds: number;
  notes: string | null;
  sets: WorkoutTemplateDraftSet[];
}

export interface WorkoutTemplateDraft {
  title: string;
  notes: string | null;
  exercises: WorkoutTemplateDraftExercise[];
}

export interface WorkoutSetShape extends SyncColumns {
  workoutExerciseId: string;
  position: number;
  weightKg: number | null;
  reps: number | null;
  durationSeconds: number | null;
  distanceMeters: number | null;
  completedAt: string | null;
}

export interface WorkoutExerciseShape extends SyncColumns {
  workoutId: string;
  exerciseId: string;
  position: number;
  restSeconds: number;
  notes: string | null;
  sets: WorkoutSetShape[];
}

/**
 * Agent-020's posted workout shape, plus sourceTemplateId and the
 * lossless notes amendment confirmed on #18 (workout and
 * workout-exercise notes mirror template and template-exercise notes).
 */
export interface WorkoutShape extends SyncColumns {
  ownerUserId: string | null;
  title: string | null;
  notes: string | null;
  status: 'active' | 'finished';
  startedAt: string;
  finishedAt: string | null;
  restEndsAt: string | null;
  restDurationSeconds: number | null;
  sourceTemplateId: string | null;
  exercises: WorkoutExerciseShape[];
}
