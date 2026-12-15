import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { BOUNDARY_ALLOWLIST } from '../eslint-boundary-allowlist.mjs';

/**
 * The boundary allowlist is a debt list, not a policy: it only shrinks. A new
 * entry is how the rule in `eslint.config.mjs` stops being enforced, so the
 * count is pinned here and must be lowered in the same commit that removes an
 * entry. Raise this number only with the reason in the PR body.
 */
describe('mobile boundary allowlist', () => {
  it('holds exactly the pinned number of legacy files', () => {
    expect(BOUNDARY_ALLOWLIST).toHaveLength(12);
  });

  it('lists files that still exist, so stale entries cannot hide', () => {
    const root = join(process.cwd(), '..', '..');
    for (const entry of BOUNDARY_ALLOWLIST) {
      expect(existsSync(join(root, entry)), entry).toBe(true);
    }
  });
});
