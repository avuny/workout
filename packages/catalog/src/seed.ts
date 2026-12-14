import type { CatalogExercise } from '@avuny/workout-contracts';

/**
 * Server catalog seed, version 1 (Slice 3, #11). Same deterministic UUIDs
 * and rows as the mobile bundled seed
 * (apps/mobile/src/features/exercises/lib/catalog-seed.ts), so a delta
 * updates the seeded local row instead of duplicating it. Keep the two
 * lists identical; both are pinned by tests (28 rows, seed IDs by index).
 * assetUrl stays null until admin sets one (image provider undecided).
 */
export const CATALOG_SEED_VERSION = 1;
const SEED_TIMESTAMP = '2026-12-12T00:00:00.000Z';
function seedId(index: number): string {
  return `01900000-0000-4000-8000-${String(index).padStart(12, '0')}`;
}
interface SeedRow {
  name: string;
  equipment: CatalogExercise['equipment'];
  primaryMuscle: CatalogExercise['primaryMuscle'];
  secondaryMuscles: CatalogExercise['secondaryMuscles'];
  exerciseType: CatalogExercise['exerciseType'];
}
const SEED_ROWS: SeedRow[] = [
  {
    name: 'Barbell Bench Press',
    equipment: 'barbell',
    primaryMuscle: 'chest',
    secondaryMuscles: ['triceps', 'shoulders'],
    exerciseType: 'weight-reps',
  },
  {
    name: 'Barbell Squat',
    equipment: 'barbell',
    primaryMuscle: 'quadriceps',
    secondaryMuscles: ['glutes', 'hamstrings', 'lower-back'],
    exerciseType: 'weight-reps',
  },
  {
    name: 'Deadlift',
    equipment: 'barbell',
    primaryMuscle: 'hamstrings',
    secondaryMuscles: ['glutes', 'lower-back', 'traps', 'forearms'],
    exerciseType: 'weight-reps',
  },
  {
    name: 'Barbell Row',
    equipment: 'barbell',
    primaryMuscle: 'upper-back',
    secondaryMuscles: ['lats', 'biceps'],
    exerciseType: 'weight-reps',
  },
  {
    name: 'Overhead Press',
    equipment: 'barbell',
    primaryMuscle: 'shoulders',
    secondaryMuscles: ['triceps', 'traps'],
    exerciseType: 'weight-reps',
  },
  {
    name: 'Dumbbell Curl',
    equipment: 'dumbbell',
    primaryMuscle: 'biceps',
    secondaryMuscles: ['forearms'],
    exerciseType: 'weight-reps',
  },
  {
    name: 'Dumbbell Lateral Raise',
    equipment: 'dumbbell',
    primaryMuscle: 'shoulders',
    secondaryMuscles: ['traps'],
    exerciseType: 'weight-reps',
  },
  {
    name: 'Dumbbell Romanian Deadlift',
    equipment: 'dumbbell',
    primaryMuscle: 'hamstrings',
    secondaryMuscles: ['glutes', 'lower-back'],
    exerciseType: 'weight-reps',
  },
  {
    name: 'Goblet Squat',
    equipment: 'dumbbell',
    primaryMuscle: 'quadriceps',
    secondaryMuscles: ['glutes', 'abdominals'],
    exerciseType: 'weight-reps',
  },
  {
    name: 'Kettlebell Swing',
    equipment: 'kettlebell',
    primaryMuscle: 'glutes',
    secondaryMuscles: ['hamstrings', 'lower-back', 'shoulders'],
    exerciseType: 'weight-reps',
  },
  {
    name: 'Lat Pulldown',
    equipment: 'machine',
    primaryMuscle: 'lats',
    secondaryMuscles: ['biceps', 'upper-back'],
    exerciseType: 'weight-reps',
  },
  {
    name: 'Leg Press',
    equipment: 'machine',
    primaryMuscle: 'quadriceps',
    secondaryMuscles: ['glutes', 'hamstrings'],
    exerciseType: 'weight-reps',
  },
  {
    name: 'Seated Cable Row',
    equipment: 'machine',
    primaryMuscle: 'upper-back',
    secondaryMuscles: ['lats', 'biceps'],
    exerciseType: 'weight-reps',
  },
  {
    name: 'Push-Up',
    equipment: 'none',
    primaryMuscle: 'chest',
    secondaryMuscles: ['triceps', 'shoulders', 'abdominals'],
    exerciseType: 'bodyweight-reps',
  },
  {
    name: 'Pull-Up',
    equipment: 'none',
    primaryMuscle: 'lats',
    secondaryMuscles: ['biceps', 'upper-back', 'forearms'],
    exerciseType: 'bodyweight-reps',
  },
  {
    name: 'Dip',
    equipment: 'none',
    primaryMuscle: 'triceps',
    secondaryMuscles: ['chest', 'shoulders'],
    exerciseType: 'weighted-bodyweight',
  },
  {
    name: 'Assisted Pull-Up',
    equipment: 'machine',
    primaryMuscle: 'lats',
    secondaryMuscles: ['biceps', 'upper-back'],
    exerciseType: 'assisted-bodyweight',
  },
  {
    name: 'Plank',
    equipment: 'none',
    primaryMuscle: 'abdominals',
    secondaryMuscles: ['shoulders', 'glutes'],
    exerciseType: 'duration',
  },
  {
    name: 'Farmer Carry',
    equipment: 'dumbbell',
    primaryMuscle: 'forearms',
    secondaryMuscles: ['traps', 'full-body'],
    exerciseType: 'duration-weight',
  },
  {
    name: 'Treadmill Run',
    equipment: 'machine',
    primaryMuscle: 'cardio',
    secondaryMuscles: ['quadriceps', 'calves', 'hamstrings'],
    exerciseType: 'distance-duration',
  },
  {
    name: 'Sled Push',
    equipment: 'plate',
    primaryMuscle: 'quadriceps',
    secondaryMuscles: ['glutes', 'calves', 'full-body'],
    exerciseType: 'weight-distance',
  },
  {
    name: 'Resistance Band Row',
    equipment: 'resistance-band',
    primaryMuscle: 'upper-back',
    secondaryMuscles: ['lats', 'biceps'],
    exerciseType: 'weight-reps',
  },
  {
    name: 'Suspension Row',
    equipment: 'suspension-band',
    primaryMuscle: 'upper-back',
    secondaryMuscles: ['lats', 'biceps', 'abdominals'],
    exerciseType: 'bodyweight-reps',
  },
  {
    name: 'Hip Thrust',
    equipment: 'barbell',
    primaryMuscle: 'glutes',
    secondaryMuscles: ['hamstrings'],
    exerciseType: 'weight-reps',
  },
  {
    name: 'Calf Raise',
    equipment: 'machine',
    primaryMuscle: 'calves',
    secondaryMuscles: [],
    exerciseType: 'weight-reps',
  },
  {
    name: 'Crunch',
    equipment: 'none',
    primaryMuscle: 'abdominals',
    secondaryMuscles: [],
    exerciseType: 'bodyweight-reps',
  },
  {
    name: 'Face Pull',
    equipment: 'machine',
    primaryMuscle: 'shoulders',
    secondaryMuscles: ['upper-back', 'traps'],
    exerciseType: 'weight-reps',
  },
  {
    name: 'Incline Dumbbell Press',
    equipment: 'dumbbell',
    primaryMuscle: 'chest',
    secondaryMuscles: ['shoulders', 'triceps'],
    exerciseType: 'weight-reps',
  },
];
export const CATALOG_SEED: CatalogExercise[] = SEED_ROWS.map((row, i) => ({
  ...row,
  id: seedId(i + 1),
  assetUrl: null,
  isCustom: false,
  ownerUserId: null,
  catalogVersion: CATALOG_SEED_VERSION,
  createdAt: SEED_TIMESTAMP,
  updatedAt: SEED_TIMESTAMP,
  deletedAt: null,
}));
