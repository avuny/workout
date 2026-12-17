/* eslint-disable @typescript-eslint/no-require-imports -- Expo config plugins are loaded by Node as CommonJS, so require is the only form that resolves. */
const { withSettingsGradle, withProjectBuildGradle } = require('expo/config-plugins');

/**
 * Google's mirror of Maven Central, ahead of the public repositories (issue 150,
 * stage 1). The apk job died twice on `429 Too Many Requests` from
 * repo.maven.apache.org while resolving `com.google.code.gson:gson:2.9.1` for
 * the React Native Gradle plugin - a shared runner IP throttled by a public
 * repository, which no amount of re-running fixes.
 *
 * The mirror is anonymous, has its own quota, and serves the exact artifact that
 * failed (verified: gson 2.9.1 pom and jar both 200). `mavenCentral()` and
 * `google()` stay behind it, so a mirror outage falls back instead of stopping
 * the build.
 *
 * A config plugin rather than an edit to `android/settings.gradle`, because
 * `expo prebuild` regenerates that file on every capture run and the fix would
 * evaporate with it.
 */
const MIRROR = 'https://maven-central.storage-download.googleapis.com/maven2/';

const repositoriesBlock = `  repositories {
    maven { url = uri("${MIRROR}") }
    mavenCentral()
    google()
    gradlePluginPortal()
  }
`;

module.exports = function withMavenMirror(config) {
  const withSettings = withSettingsGradle(config, (cfg) => {
    if (!cfg.modResults.contents.includes(MIRROR)) {
      // pluginManagement resolves the React Native Gradle plugin's classpath,
      // which is where the 429 happened.
      cfg.modResults.contents = cfg.modResults.contents.replace(
        /pluginManagement\s*\{/,
        (match) => `${match}\n${repositoriesBlock}`,
      );
    }
    return cfg;
  });

  return withProjectBuildGradle(withSettings, (cfg) => {
    if (cfg.modResults.contents.includes(MIRROR)) return cfg;
    // And the app's own dependencies resolve through allprojects.repositories.
    cfg.modResults.contents = cfg.modResults.contents.replace(
      /allprojects\s*\{\s*repositories\s*\{/,
      (match) => `${match}\n    maven { url = uri("${MIRROR}") }`,
    );
    return cfg;
  });
};
