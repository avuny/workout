import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

/** Component render tests opt into jsdom with a per-file @vitest-environment comment. */
export default defineConfig({
  resolve: {
    alias: {
      // Uniwind resolves classNames through Metro; its ESM entry does not
      // load under vitest, so tests use the recording stub (#65).
      uniwind: fileURLToPath(new URL('./src/test/uniwind-stub.ts', import.meta.url)),
    },
  },
});
