import { CATALOG_SEED } from '../../exercises/lib/catalog-seed';
import type { WorkoutTemplate } from '../types';

/**
 * Bundled example templates (#158).
 *
 * The design spec asks for an "Example Templates" section with a read-only
 * card (`docs/modules/design-system/spec.md:552` and `:577` — "Full Body
 * Foundations", six exercises, "Example Template - Read-only") and the app
 * shipped the section, the copy and the read-only plumbing without ever
 * shipping a row: every `is_example` row in the tree came from a test. This
 * module is the producer.
 *
 * Deterministic UUIDs, the same rule the catalog seed follows, so a re-seed
 * updates the same rows instead of duplicating them. Exercise ids are
 * resolved by name from the bundled catalog rather than written out here, so
 * reordering or renaming the catalog cannot leave an example pointing at
 * nothing: the lookup throws, and a test pins that every reference resolves.
 */
export const EXAMPLE_TEMPLATES_VERSION = 1;

const SEED_TIMESTAMP = '2026-12-17T00:00:00.000Z';

function exampleId(index: number): string {
  return `01910000-0000-4000-8000-${String(index).padStart(12, '0')}`;
}

type SeedSet = { reps: number; weightKg: number | null };
type SeedExercise = { name: string; restSeconds: number; sets: SeedSet[] };

/** The spec's one example: a full-body session a beginner can start as-is. */
const FULL_BODY_FOUNDATIONS: SeedExercise[] = [
  {
    name: 'Barbell Squat',
    restSeconds: 120,
    sets: [
      { reps: 8, weightKg: 60 },
      { reps: 8, weightKg: 60 },
      { reps: 8, weightKg: 60 },
    ],
  },
  {
    name: 'Barbell Bench Press',
    restSeconds: 120,
    sets: [
      { reps: 10, weightKg: 40 },
      { reps: 10, weightKg: 40 },
      { reps: 10, weightKg: 40 },
    ],
  },
  {
    name: 'Barbell Row',
    restSeconds: 90,
    sets: [
      { reps: 10, weightKg: 35 },
      { reps: 10, weightKg: 35 },
      { reps: 10, weightKg: 35 },
    ],
  },
  {
    name: 'Overhead Press',
    restSeconds: 90,
    sets: [
      { reps: 8, weightKg: 25 },
      { reps: 8, weightKg: 25 },
      { reps: 8, weightKg: 25 },
    ],
  },
  {
    name: 'Seated Cable Row',
    restSeconds: 90,
    sets: [
      { reps: 12, weightKg: 30 },
      { reps: 12, weightKg: 30 },
      { reps: 12, weightKg: 30 },
    ],
  },
  {
    name: 'Dumbbell Curl',
    restSeconds: 60,
    sets: [
      { reps: 12, weightKg: 10 },
      { reps: 12, weightKg: 10 },
    ],
  },
];

/** Catalog id for a bundled exercise name; throws rather than seeding a dangling reference. */
function catalogExerciseId(name: string): string {
  const row = CATALOG_SEED.find((exercise) => exercise.name === name);
  if (!row) {
    throw new Error(
      `Example template references "${name}", which the bundled catalog does not carry.`,
    );
  }
  return row.id;
}

function buildExampleTemplate(
  index: number,
  title: string,
  exercises: readonly SeedExercise[],
): WorkoutTemplate {
  return {
    id: exampleId(index),
    ownerUserId: null,
    isExample: true,
    title,
    notes: null,
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
    deletedAt: null,
    exercises: exercises.map((exercise, exerciseIndex) => ({
      id: exampleId(100 + index * 100 + exerciseIndex),
      templateId: exampleId(index),
      exerciseId: catalogExerciseId(exercise.name),
      position: exerciseIndex,
      restSeconds: exercise.restSeconds,
      notes: null,
      createdAt: SEED_TIMESTAMP,
      updatedAt: SEED_TIMESTAMP,
      deletedAt: null,
      sets: exercise.sets.map((set, setIndex) => ({
        id: exampleId(5000 + index * 100 + exerciseIndex * 10 + setIndex),
        templateExerciseId: exampleId(100 + index * 100 + exerciseIndex),
        position: setIndex,
        weightKg: set.weightKg,
        reps: set.reps,
        durationSeconds: null,
        distanceMeters: null,
        createdAt: SEED_TIMESTAMP,
        updatedAt: SEED_TIMESTAMP,
        deletedAt: null,
      })),
    })),
  };
}

export const EXAMPLE_TEMPLATES: readonly WorkoutTemplate[] = [
  buildExampleTemplate(1, 'Full Body Foundations', FULL_BODY_FOUNDATIONS),
];
