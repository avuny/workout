import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { stripComments } from './scan-source';

/**
 * The class layer is the styling rule; an inline style object is a component
 * that has not moved onto it yet. A rule with no check is a preference, and
 * this one sat in two documents while only 7 of 82 components used
 * `className` (#251). This is the check, in the shape the raw-colour rule in
 * `theme-parity.test.ts` already uses: an allowlist of the files that predate
 * the rule, pinned to a number that only shrinks.
 *
 * An inline style object here is a `style={{ ... }}` literal in a `.tsx`
 * component under `src/` or `app/` — the definition behind the audit count
 * of 40 at `11bb2c43`. `StyleSheet.create` is not counted: it is a named
 * stylesheet, not an inline object, and widening this scan to it is a
 * coordinator call, not a silent scope change in this test.
 *
 * Fixing a file means deleting its line below and lowering the pinned count
 * in the same commit. The count is never raised: a new file carrying an
 * inline style object fails this test by name, and so does an allowlisted
 * file that no longer carries one, because a stale line is how a ratchet
 * quietly stops ratcheting.
 */

// Files carrying an inline style object when this landed, counted at
// dev 11bb2c4348e76293d5dbcf84f17d734339e493d5. This list only shrinks.
const INLINE_STYLE_ALLOWLIST = [
  'app/(tabs)/profile.tsx',
  'app/(tabs)/workout.tsx',
  'app/template-editor.tsx',
  'src/features/app-shell/entry-loading.tsx',
  'src/features/app-shell/workout-history-switch.tsx',
  'src/features/auth/screens/auth-screen.tsx',
  'src/features/auth/screens/forgot-password-screen.tsx',
  'src/features/auth/screens/verify-email-screen.tsx',
  'src/features/exercises/components/custom-exercise-form-view.tsx',
  'src/features/exercises/components/exercise-list-view.tsx',
  'src/features/history/components/history-detail-view.tsx',
  'src/features/onboarding/onboarding-step-screen.tsx',
  'src/features/onboarding/slide-carousel.tsx',
  'src/features/profile/components/linked-providers.tsx',
  'src/features/workout-templates/components/template-editor-view.tsx',
  'src/features/workout-templates/components/template-list-view.tsx',
  'src/features/workouts/components/exercise-picker-view.tsx',
  'src/features/workouts/components/workout-view.tsx',
  'src/ui/badge.tsx',
  'src/ui/font-gate.tsx',
  'src/ui/form.tsx',
  'src/ui/input.tsx',
  'src/ui/kit/auth-header.tsx',
  'src/ui/kit/auth-input.tsx',
  'src/ui/kit/avatar-chip.tsx',
  'src/ui/kit/brand-mark.tsx',
  'src/ui/kit/buttons.tsx',
  'src/ui/kit/checkbox.tsx',
  'src/ui/kit/hero-band.tsx',
  'src/ui/kit/otp-field.tsx',
  'src/ui/kit/segmented-tabs.tsx',
  'src/ui/kit/segmented.tsx',
  'src/ui/kit/social-button.tsx',
  'src/ui/kit/text-field.tsx',
  'src/ui/list.tsx',
  'src/ui/select.tsx',
  'src/ui/separator.tsx',
  'src/ui/skeleton.tsx',
  'src/ui/state.tsx',
  'src/ui/tab-bar.tsx',
];
const INLINE_STYLE_ALLOWLIST_SIZE = 40;

const INLINE_STYLE = /\bstyle=\{\{/;
const packageRoot = join(process.cwd());

function componentFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return componentFiles(full);
    return name.endsWith('.tsx') && !name.endsWith('.test.tsx') ? [full] : [];
  });
}

function carriesInlineStyle(file: string): boolean {
  // Comments are not code: a comment naming the pattern is not a component
  // carrying it, and a gate that says it is teaches people to reword
  // comments instead of trusting the gate (theme-parity, #126).
  return INLINE_STYLE.test(stripComments(readFileSync(join(packageRoot, file), 'utf8')));
}

describe('inline style ratchet', () => {
  it('no component outside the allowlist carries an inline style object', () => {
    const offenders = [
      ...componentFiles(join(packageRoot, 'src')),
      ...componentFiles(join(packageRoot, 'app')),
    ]
      .map((file) => file.slice(packageRoot.length + 1))
      .filter((file) => !INLINE_STYLE_ALLOWLIST.includes(file))
      .filter(carriesInlineStyle);
    expect(
      offenders,
      'style through the class layer (semantic role classes), or the count has gone up',
    ).toEqual([]);
  });

  it('the allowlist is pinned and only shrinks', () => {
    expect(INLINE_STYLE_ALLOWLIST).toHaveLength(INLINE_STYLE_ALLOWLIST_SIZE);
    expect(new Set(INLINE_STYLE_ALLOWLIST).size).toBe(INLINE_STYLE_ALLOWLIST.length);
  });

  it('every allowlisted file exists and still carries an inline style object', () => {
    for (const file of INLINE_STYLE_ALLOWLIST) {
      expect(existsSync(join(packageRoot, file)), file).toBe(true);
      expect(
        carriesInlineStyle(file),
        `${file} no longer carries an inline style object: delete its allowlist line and lower INLINE_STYLE_ALLOWLIST_SIZE in the same commit`,
      ).toBe(true);
    }
  });
});
