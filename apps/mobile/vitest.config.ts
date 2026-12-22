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
      // `react-native-svg` ships sources vitest cannot parse and jsdom cannot
      // draw; the restyle hero's radial glow is asserted through a stub that
      // keeps its props (#150 stage 2).
      'react-native-svg': fileURLToPath(
        new URL('./src/test/react-native-svg-stub.tsx', import.meta.url),
      ),
      // `react-native-safe-area-context` ships sources vitest cannot parse
      // (`Unexpected token 'typeof'` at import, #65): the tabs layout and
      // `components/ui/screen-inset.ts` read insets, so suites rendering them died
      // at import. Zero insets in jsdom; a suite pinning a specific inset
      // still mocks the package with its own values.
      'react-native-safe-area-context': fileURLToPath(
        new URL(
          './src/test/react-native-safe-area-context-stub.tsx',
          import.meta.url,
        ),
      ),
    },
  },
});
