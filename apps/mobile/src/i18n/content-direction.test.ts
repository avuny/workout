import { describe, expect, it } from 'vitest';
import { contentDirection } from './content-direction';

describe('contentDirection (#179)', () => {
  it.each([
    ['Full Body Foundations', 'ltr'],
    ['Barbell Squat, Barbell Bench Press, Barbell Row', 'ltr'],
    ['تمرين', 'rtl'],
    ['التمرين', 'rtl'],
    ['دفع - Push Day', 'rtl'],
    ['Push Day - دفع', 'ltr'],
    ['', 'ltr'],
    ['12 · 3', 'ltr'],
  ] as const)('reads %s as %s', (text, expected) => {
    expect(contentDirection(text)).toBe(expected);
  });

  it('decides on the first strong character, not the first character', () => {
    // A leading digit or bracket is neutral: the first letter decides.
    expect(contentDirection('1. تمرين')).toBe('rtl');
    expect(contentDirection('1. Push Day')).toBe('ltr');
  });

  it('does not read punctuation or emoji as a direction', () => {
    expect(contentDirection('— · 12 🏋️')).toBe('ltr');
  });
});
