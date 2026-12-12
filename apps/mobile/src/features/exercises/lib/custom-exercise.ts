export interface CustomExerciseInput { name: string; equipment: string; primaryMuscle: string; secondaryMuscles?: string[]; exerciseType?: string; photoUri?: string | null; }
export interface CustomExercise extends Required<Omit<CustomExerciseInput,'photoUri'>> { id: string; photoUri: string | null; isCustom: true; createdAt: string; updatedAt: string; deletedAt: string | null; }
export function validateCustomExercise(input: CustomExerciseInput): string[] {
  const errors: string[] = [];
  if (!input.name.trim()) errors.push('name-required');
  if (!input.equipment.trim()) errors.push('equipment-required');
  if (!input.primaryMuscle.trim()) errors.push('primary-muscle-required');
  return errors;
}
export function createCustomExercise(input: CustomExerciseInput, id: string, now: string): CustomExercise {
  const errors = validateCustomExercise(input);
  if (errors.length) throw new Error(errors.join(','));
  return { id, name: input.name.trim(), equipment: input.equipment.trim(), primaryMuscle: input.primaryMuscle.trim(), secondaryMuscles: input.secondaryMuscles ?? [], exerciseType: input.exerciseType?.trim() || 'strength', photoUri: input.photoUri ?? null, isCustom: true, createdAt: now, updatedAt: now, deletedAt: null };
}
export function searchExercises<T extends {name:string;primaryMuscle:string;equipment:string}>(items:T[],query:string):T[]{const q=query.trim().toLowerCase();return q?items.filter(i=>[i.name,i.primaryMuscle,i.equipment].some(v=>v.toLowerCase().includes(q))):items;}
