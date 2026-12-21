/**
 * The app's version, and the About row that would show it (#246).
 *
 * **No row uses this today.** The About row was dropped on the owner's
 * decision: `package.json` says `0.0.0`, so the row would render a
 * placeholder on a screen he opens, and no version row beats a version
 * row that reads like filler. The constant and its pin stay, because
 * the row comes back the moment a real version exists and the read is
 * the part that was right.
 *
 * `app.json` carries no version, and `expo-constants` is not a
 * dependency, so the only version that exists in this app is
 * `package.json`'s. It is pinned here rather than imported so the
 * bundle does not pull a package manifest in for one string, and
 * `version.test.ts` fails when the two drift apart, the same pattern
 * the staged migration SQL uses.
 */
export const APP_VERSION = '0.0.0';
