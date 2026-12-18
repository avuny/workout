import { describe, expect, it } from 'vitest';
import { elapsedSeconds, restRemainingSeconds } from './timing';
import {
  formatDistance,
  formatDuration,
  formatWeight,
  kgToLb,
  lbToKg,
  parseWeightInput,
} from './units';

describe('kg storage with kg/lb display', () => {
  it('converts both ways without drifting the stored kg value', () => {
    expect(kgToLb(100)).toBeCloseTo(220.462, 3);
    expect(lbToKg(kgToLb(62.5))).toBeCloseTo(62.5, 10);
    const labels = { weightKg: 'kg', weightLb: 'lb' };
    expect(formatWeight(100, 'kg', labels)).toBe('100 kg');
    expect(formatWeight(100, 'lb', labels)).toBe('220.5 lb');
    expect(formatWeight(null, 'kg', labels)).toBe('');
    // Shipped Arabic unit labels reach the formatter (#131): the raw
    // 'kg'/'lb' symbols used to bypass the catalogue entirely.
    expect(
      formatWeight(100, 'kg', { weightKg: 'كغ', weightLb: 'رطل' }),
    ).toBe('100 كغ');
    const distance = {
      kilometres: (value: string) => `${value} km`,
      metres: (value: string) => `${value} m`,
    };
    expect(formatDistance(1500, distance)).toBe('1.5 km');
    expect(formatDistance(400, distance)).toBe('400 m');
    expect(formatDistance(null, distance)).toBe('');
  });

  it('parses display-unit input back into stored kg', () => {
    expect(parseWeightInput('60', 'kg')).toEqual({ ok: true, weightKg: 60 });
    const parsed = parseWeightInput('132.3', 'lb');
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(parsed.weightKg).toBeCloseTo(60.01, 2);
    expect(parseWeightInput('', 'kg')).toEqual({ ok: true, weightKg: null });
    expect(parseWeightInput('-5', 'kg')).toEqual({ ok: false });
    expect(parseWeightInput('heavy', 'kg')).toEqual({ ok: false });
  });
});

describe('wall-clock timing', () => {
  it('derives elapsed time from started_at after a relaunch gap', () => {
    const workout = {
      startedAt: '2026-12-12T07:00:00.000Z',
      finishedAt: null,
    };
    // App killed at 07:10, relaunched at 07:47: elapsed is still exact.
    expect(elapsedSeconds(workout, new Date('2026-12-12T07:47:30.000Z'))).toBe(
      47 * 60 + 30,
    );
    expect(
      elapsedSeconds(
        { ...workout, finishedAt: '2026-12-12T07:52:00.000Z' },
        new Date('2026-12-12T09:00:00.000Z'),
      ),
    ).toBe(52 * 60);
  });

  it('derives rest remaining from the persisted rest end', () => {
    const workout = { restEndsAt: '2026-12-12T07:12:00.000Z' };
    expect(
      restRemainingSeconds(workout, new Date('2026-12-12T07:11:15.000Z')),
    ).toBe(45);
    expect(
      restRemainingSeconds(workout, new Date('2026-12-12T07:13:00.000Z')),
    ).toBe(0);
    expect(restRemainingSeconds({ restEndsAt: null }, new Date())).toBe(0);
  });

  it('formats durations for elapsed and rest display', () => {
    expect(formatDuration(0)).toBe('0:00');
    expect(formatDuration(125)).toBe('2:05');
    expect(formatDuration(3725)).toBe('1:02:05');
  });
});
