/**
 * The version the About row shows (#246).
 *
 * `app.json` carries no version, and `expo-constants` is not a
 * dependency, so the only version that exists in this app is
 * `package.json`'s. It is pinned here rather than imported so the
 * bundle does not pull a package manifest in for one string, and
 * `version.test.ts` fails when the two drift apart, the same pattern
 * the staged migration SQL uses.
 */
export const APP_VERSION = '0.0.0';
