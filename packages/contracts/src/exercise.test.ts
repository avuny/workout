import { describe, expect, it } from 'vitest';
import { equipmentSchema } from './exercise';
describe('exercise contracts', () => { it('accepts known equipment', () => { expect(equipmentSchema.parse('barbell')).toBe('barbell'); }); });
