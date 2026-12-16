import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

/** Component render tests opt into jsdom with a per-file @vitest-environment comment. */
export default defineConfig({
  resolve: {
    alias: [
      // Uniwind resolves classNames through Metro; its ESM entry does not load
      // under vitest, so tests use the recording stub (#65).
      {
        find: 'uniwind',
        replacement: fileURLToPath(new URL('./src/test/uniwind-stub.ts', import.meta.url)),
      },
      // The icon font's loader does not parse under vitest, and every screen that
      // draws a leading icon would fail to import without this. Exact match on
      // purpose: subpath imports such as `@expo/vector-icons/Ionicons` resolve
      // the real package, which works, and a prefix alias would swallow them.
      {
        find: /^@expo\/vector-icons$/,
        replacement: fileURLToPath(new URL('./src/test/vector-icons-stub.tsx', import.meta.url)),
      },
    ],
  },
});
