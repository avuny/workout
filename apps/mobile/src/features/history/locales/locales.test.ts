import { describe, expect, it } from 'vitest';
import { historyAr } from './ar';
import { historyEn } from './en';

function keys(value: unknown, prefix = ''): string[] {
  if (typeof value !== 'object' || value === null) return [prefix];
  return Object.entries(value).flatMap(([key, child]) =>
    keys(child, prefix ? `${prefix}.${key}` : key),
  );
}

describe('history locales', () => {
  it('en and ar carry identical keys', () => {
    expect(keys(historyAr).sort()).toEqual(keys(historyEn).sort());
    expect(historyAr.list.title).not.toBe(historyEn.list.title);
  });
});
