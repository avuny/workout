import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The keyboard-dismissal defect is a property of a *container*, not of a screen
 * (#268). With the default `keyboardShouldPersistTaps="never"`, the first tap
 * after typing is swallowed by the keyboard dismissing itself: a person types a
 * weight and taps Complete set and nothing happens, or types a template title
 * and taps Add exercise and nothing happens.
 *
 * #268 fixed the two containers the device run had exposed - the session screen
 * and the picker. Two more were found by the capture harness a night later and
 * three by walking the tree while writing this file, which is the argument for
 * the check: a defect that is fixed screen by screen is found screen by screen.
 *
 * So this enumerates every file that renders a text input *and* a scroll
 * container, and fails if one appears that nobody has decided about. The list
 * is deliberately literal: adding a screen with a field in a list has to edit
 * this test, and that edit is the moment to ask the question.
 */
/**
 * The values the prop is actually set to in a file, with comments removed first.
 *
 * Both spellings count, because both are real: a JSX attribute
 * (`keyboardShouldPersistTaps="handled"`) and an object property on a navigator
 * screen (`keyboardShouldPersistTaps: 'handled'`), which is the form
 * `app/template-editor.tsx` uses. Comments are stripped rather than tolerated:
 * a comment is a note about the prop, not the prop.
 */
function persistValues(source: string): string[] {
  const withoutComments = source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .filter((line) => !line.trim().startsWith('//'))
    .join('\n');
  return [...withoutComments.matchAll(/keyboardShouldPersistTaps\s*[:=]\s*['"]([^'"]*)['"]/g)].map(
    (match) => match[1],
  );
}

const ROOTS = ['app', 'src'];
const INPUT = /<(TextInput|TextField|StoreField)\b/;
const CONTAINER = /<(ScrollView|FlatList|SectionList)\b/;

function sourceFiles(dir: string, found: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) {
      if (entry === 'node_modules') continue;
      sourceFiles(path, found);
    } else if (path.endsWith('.tsx') && !path.includes('.test.')) {
      found.push(path);
    }
  }
  return found;
}

const MOBILE = join(__dirname, '..');
const files = ROOTS.flatMap((root) => sourceFiles(join(MOBILE, root)));

const hostsAnInput = files
  .filter((file) => {
    const text = readFileSync(file, 'utf8');
    return INPUT.test(text) && CONTAINER.test(text);
  })
  .map((file) => file.slice(MOBILE.length + 1))
  .sort();

/**
 * The routes are the exception the scan cannot see: `app/template-editor.tsx`
 * owns the ScrollView that hosts the editor's title field, but the field itself
 * is rendered by the child component. `app/(tabs)/workout.tsx` is the same shape
 * and is the one that mattered (#267): its ScrollView hosts the whole session,
 * including the set fields, and the default "never" there ate the first tap
 * after typing while the inner scroller's prop looked like it had fixed it.
 */
const ROUTES = ['app/template-editor.tsx', 'app/(tabs)/workout.tsx'];
const KNOWN = [...hostsAnInput, ...ROUTES].sort();

describe('every scroll container that hosts a text input keeps taps alive (#268)', () => {
  it('knows every such file, so a new one cannot appear quietly', () => {
    // Both sides are literal on purpose: a screen that adds a field inside a
    // list has to come here and say so.
    expect(KNOWN).toEqual([
      'app/(tabs)/workout.tsx',
      'app/template-editor.tsx',
      'src/features/auth/screens/auth-screen.tsx',
      'src/features/exercises/components/custom-exercise-form-view.tsx',
      'src/features/exercises/components/exercise-list-view.tsx',
      'src/features/history/components/history-detail-view.tsx',
      'src/features/workouts/components/exercise-picker-view.tsx',
      'src/features/workouts/components/workout-view.tsx',
    ]);
  });

  it('sets keyboardShouldPersistTaps to handled in each of them, by value', () => {
    // Presence is not the property. The first version of this guard asked
    // `includes('keyboardShouldPersistTaps')`, so `="never"` passed, and so did a
    // comment that mentioned the prop - two of these seven files carry such a
    // comment. That is the third guard today that stayed green with its defect
    // present, so the class is named in the PR body rather than the incident.
    const wrong = KNOWN.map(
      (file): [string, string[]] => [
        file,
        persistValues(readFileSync(join(MOBILE, file), 'utf8')),
      ],
    ).filter(
      ([, values]) =>
        values.length === 0 || values.some((value: string) => value !== 'handled'),
    );
    expect(wrong).toEqual([]);
  });

  it('does not let a comment count as the prop', () => {
    // The inversion this guard has to survive: a file whose only mention of the
    // prop is a comment must fail by name. workout-view.tsx carries exactly such
    // a comment above the real prop, which is how the old guard could pass on a
    // file it had never read the value of.
    const withComment = `
      // keyboardShouldPersistTaps="handled": the same rule #268 put here.
      {/* keyboardShouldPersistTaps="handled" */}
      <ScrollView>{children}</ScrollView>
    `;
    expect(persistValues(withComment)).toEqual([]);
    const withNever = '<ScrollView keyboardShouldPersistTaps="never" />';
    expect(persistValues(withNever)).toEqual(['never']);
    const asObject = `<Screen options={{ keyboardShouldPersistTaps: 'handled' }} />`;
    expect(persistValues(asObject)).toEqual(['handled']);
  });
});
