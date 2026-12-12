import { describe, expect, it } from 'vitest';
import { createCustomExercise, searchExercises, validateCustomExercise } from './custom-exercise';
describe('custom exercises', () => {
  it('rejects invalid form', () => { expect(validateCustomExercise({name:'',equipment:'',primaryMuscle:''})).toHaveLength(3); });
  it('creates sync-ready custom exercise', () => { const e=createCustomExercise({name:'Sled Push',equipment:'sled',primaryMuscle:'quads'},'id-1','2026-12-12T00:00:00Z'); expect(e.isCustom).toBe(true); expect(e.deletedAt).toBeNull(); });
  it('searches list', () => { expect(searchExercises([{name:'Sled Push',primaryMuscle:'quads',equipment:'sled'}],'sled')).toHaveLength(1); });
});
