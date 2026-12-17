import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

/** Component render tests opt into jsdom with a per-file @vitest-environment comment. */
export default defineConfig({
  resolve: {
    alias: {
      // Uniwind resolves classNames through Metro; its ESM entry does not
      // load under vitest, so tests use the recording stub (#65).
      uniwind: fileURLToPath(new URL('./src/test/uniwind-stub.ts', import.meta.url)),
      // The icon font component throws under jsdom when rendered (#106);
      // glyphs are capture evidence, so tests alias the package to a stub.
      '@expo/vector-icons/Ionicons': fileURLToPath(
        new URL('./src/test/vector-icons-stub.tsx', import.meta.url),
      ),
      // The screens import the package root (`{ Feather }`), which resolves to
      // the same font component and throws the same way under jsdom.
      '@expo/vector-icons': fileURLToPath(
        new URL('./src/test/vector-icons-stub.tsx', import.meta.url),
      ),
    },
  },
});
