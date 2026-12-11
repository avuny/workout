import { defineConfig } from 'orval';

// Generated from apps/server/openapi/openapi.json (contracts are source of
// truth). Regenerate with `pnpm api:generate`; CI checks freshness.
export default defineConfig({
  workout: {
    input: '../server/openapi/openapi.json',
    output: {
      target: './src/api/generated.ts',
      client: 'fetch',
      mode: 'single',
      override: {
        mutator: { path: './src/api/mutator.ts', name: 'customInstance' },
      },
    },
  },
});
