import { describe, expect, it } from 'vitest';
import { createLocaleChoice } from './locale-choice';
import type { Locale } from './locale';

function harness(persist: (locale: Locale) => Promise<void>) {
  const seen: Locale[] = [];
  const choice = createLocaleChoice({
    initial: 'en',
    persist,
    onChange: (locale) => seen.push(locale),
  });
  return { choice, seen };
}

describe('locale choice (#18 7682396271)', () => {
  it('applies the stored choice only before any user choice', async () => {
    const { choice, seen } = harness(async () => {});
    choice.applyStored('ar');
    expect(choice.current()).toBe('ar');

    await choice.choose('en');
    choice.applyStored('ar');
    expect(choice.current()).toBe('en');
    expect(seen).toEqual(['ar', 'en']);
  });

  it('reverts a failed latest choice to the last confirmed locale', async () => {
    const { choice, seen } = harness(async (locale) => {
      if (locale === 'en') throw new Error('write failed');
    });
    await choice.choose('ar');
    await expect(choice.choose('en')).rejects.toThrow('write failed');
    // Stored truth is still 'ar'; the optimistic 'en' must not stick.
    expect(choice.current()).toBe('ar');
    expect(seen).toEqual(['ar', 'en', 'ar']);
  });

  it('a superseded failure does not clobber the newer choice', async () => {
    let failFirst!: (error: Error) => void;
    let calls = 0;
    const { choice } = harness(() => {
      calls += 1;
      if (calls === 1) {
        return new Promise<void>((_resolve, reject) => {
          failFirst = reject;
        });
      }
      return Promise.resolve();
    });
    const first = choice.choose('ar');
    const second = choice.choose('en');
    // Persists run on the serialised queue; let the first start.
    await Promise.resolve();
    failFirst(new Error('write failed'));
    await expect(first).rejects.toThrow('write failed');
    await second;
    expect(choice.current()).toBe('en');
  });

  it('serialises persists so the stored value ends at the last choice', async () => {
    const order: Locale[] = [];
    const { choice } = harness(async (locale) => {
      await new Promise((resolve) => setTimeout(resolve, 1));
      order.push(locale);
    });
    await Promise.all([choice.choose('ar'), choice.choose('en')]);
    expect(order).toEqual(['ar', 'en']);
    expect(choice.current()).toBe('en');
  });
});
