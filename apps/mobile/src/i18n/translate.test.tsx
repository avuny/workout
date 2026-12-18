/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { createTranslator } from './translate';
import type { Locale } from './locale';

// No globals in this config, so testing-library's auto-cleanup does not run.
afterEach(cleanup);

const counts = [0, 1, 2, 3, 11, 100] as const;

function PluralCopy({ locale }: { locale: Locale }) {
  const t = createTranslator(locale);
  return (
    <div>
      {counts.map((count) => (
        <span key={count}>
          {t('templates.exerciseCount', { count })} ·{' '}
          {t('templates.setCount', { count })}
        </span>
      ))}
    </div>
  );
}

/**
 * #185: `entryText` called `new Intl.PluralRules(locale).select(count)`.
 * Node provides `Intl.PluralRules`, so tsc and the unit suite passed;
 * Hermes does not, so rendering the first plural entry on device threw
 * `TypeError: Cannot read property 'prototype' of undefined` (TemplateRow
 * on PR #181, logcat in comment 7825959041). This test mounts a component
 * that renders plural catalogue copy through the real translator with
 * `Intl.PluralRules` deleted — the device condition. A module-level
 * assertion would pass on Node and prove nothing.
 *
 * On `dev` the Arabic catalogue has no plural entry yet, so the `ar` case
 * renders the English fallback entry; the plural-category code still runs
 * on that path and threw pre-fix. The `ar` CLDR branches get an Arabic
 * entry to exercise when the adoption slices land their copy.
 */
describe('plural render without Intl.PluralRules (#185)', () => {
  it.each(['en', 'ar'] as const)(
    'renders plural copy in %s on a Hermes-shaped Intl',
    (locale) => {
      const intl = Intl as { PluralRules?: unknown };
      const saved = intl.PluralRules;
      delete intl.PluralRules;
      try {
        render(<PluralCopy locale={locale} />);
      } finally {
        intl.PluralRules = saved;
      }
      expect(screen.getByText('0 exercises · 0 sets')).toBeTruthy();
      expect(screen.getByText('1 exercise · 1 set')).toBeTruthy();
      expect(screen.getByText('2 exercises · 2 sets')).toBeTruthy();
      expect(screen.getByText('3 exercises · 3 sets')).toBeTruthy();
      expect(screen.getByText('11 exercises · 11 sets')).toBeTruthy();
      expect(screen.getByText('100 exercises · 100 sets')).toBeTruthy();
    },
  );
});
