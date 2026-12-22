import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

import { BOUNDARY_ALLOWLIST } from './apps/mobile/eslint-boundary-allowlist.mjs';

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/node_modules/**',
      '**/.expo/**',
      '**/.turbo/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{js,mjs,cjs,ts,tsx}'],
    languageOptions: {
      globals: { ...globals.node, ...globals.browser },
    },
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },

// Mobile boundary rules (#65 refactor S0). The mobile guide in
// apps/mobile/AGENTS.md is the rule: only a feature's api entry imports the
// generated client, and other code imports a feature's index.ts, never its
// internals. Files that predate the rule are listed in
// apps/mobile/eslint-boundary-allowlist.mjs and that list only shrinks.
{
  files: ['apps/mobile/**/*.{ts,tsx}'],
  ignores: [
    'apps/mobile/src/api/**',
    'apps/mobile/src/features/*/api/**',
    'apps/mobile/src/features/*/*-api.ts',
    // The sync module's api entry, same rule: only sync-api.ts
    // imports the generated client (#16 transport swap).
    'apps/mobile/src/sync/*-api.ts',
    ...BOUNDARY_ALLOWLIST,
  ],
  rules: {
    'no-restricted-imports': [
      'error',
      {
        patterns: [
          {
            group: ['**/api/generated', '**/api/mutator', '**/api/config'],
            message:
              'Only <feature>-api.ts imports the generated client (apps/mobile/AGENTS.md, API boundary).',
          },
          {
            group: ['**/features/*/**'],
            message:
              "Import the feature's index.ts, not its internals (apps/mobile/AGENTS.md, Layout).",
          },
        ],
      },
    ],
  },
},
// components/avuny/<feature> is that feature's components folder under the
// books structure (#252): its imports of the feature's own lib/types are
// intra-feature, the same imports ../lib/... made before the move, and the
// **/features/*/** pattern above cannot tell them from a cross-feature deep
// import. The generated-client ban still applies here in full.
{
  files: ['apps/mobile/components/avuny/**/*.{ts,tsx}'],
  rules: {
    'no-restricted-imports': [
      'error',
      {
        patterns: [
          {
            group: ['**/api/generated', '**/api/mutator', '**/api/config'],
            message:
              'Only <feature>-api.ts imports the generated client (apps/mobile/AGENTS.md, API boundary).',
          },
        ],
      },
    ],
  },
},
);
