/**
 * Whether this build holds every display clock still, for the capture harness.
 *
 * uiautomator waits for 500ms without an accessibility event before it will
 * dump a window. A one-second display tick emits four events - a TextView, its
 * ScrollView, the parent and one more - spread over about 450ms of every
 * second, so the quiet gap is never long enough: every dump of a screen with a
 * live clock returned "ERROR: could not get idle state" and an empty tree, and
 * the capture harness could not see a single control on it.
 *
 * Baked by the captures workflow only. The APK a person installs has no such
 * variable and gets `false`, so nothing a user runs is affected.
 */
export const FROZEN_FOR_CAPTURE =
  process.env.EXPO_PUBLIC_CAPTURE_FREEZE_CLOCK === '1';
