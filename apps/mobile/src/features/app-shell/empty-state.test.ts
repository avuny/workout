import { describe, expect, it } from 'vitest';
import { EMPTY_STATES } from './empty-state-copy';

describe('empty states on a fresh install (#25)', () => {
  it('explains the empty History and Workout tabs instead of echoing the tab name', () => {
    for (const key of ['history', 'workout'] as const) {
      const copy = EMPTY_STATES[key];
      expect(copy.title.trim().length).toBeGreaterThan(0);
      expect(copy.body.trim().length).toBeGreaterThan(0);
      expect(copy.title.toLowerCase()).not.toBe(key);
      expect(copy.body.toLowerCase()).not.toBe(key);
    }
  });

  it('tells the user what to do next in Workout and what will appear in History', () => {
    expect(EMPTY_STATES.workout.body).toMatch(/start/i);
    expect(EMPTY_STATES.history.body).toMatch(/finish|shows up/i);
  });

  it('gives every empty tab its own copy', () => {
    const titles = Object.values(EMPTY_STATES).map((c) => c.title);
    expect(new Set(titles).size).toBe(titles.length);
  });
});
