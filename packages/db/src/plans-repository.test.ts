import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  InMemoryPlansRepository,
  orderPlansForSave,
  PLAN_SEED,
  PLAN_SEED_VERSION,
} from './plans-repository';
import { runPlansRepositoryContract } from './plans-repository-contract';

/**
 * The in-memory implementation runs the shared contract today. The
 * Drizzle implementation joins this suite with
 * `runPlansRepositoryContract('postgres', async () => new DrizzlePlansRepository(testDb))`
 * once a database is reachable (freshly migrated with `0005`, nothing
 * written since); it is not bound or exercised here because no
 * database exists in this environment and none may be provisioned.
 */
runPlansRepositoryContract(
  'in-memory',
  async () => new InMemoryPlansRepository(),
);

describe('orderPlansForSave (demote before promote)', () => {
  it('writes every non-default row before the default, whatever the input order', () => {
    const [free, pro] = PLAN_SEED;
    // Promotion listed first, as a caller naturally would: the demoted
    // row must still be written first or the one-default partial unique
    // index trips mid-batch on Postgres.
    const promoted = { ...pro!, isDefault: true };
    const demoted = { ...free!, isDefault: false };
    const other = {
      ...pro!,
      id: '00000000-0000-4000-8000-000000000003',
      slug: 'team',
    };
    const input = [promoted, other, demoted];

    const ordered = orderPlansForSave(input);
    expect(ordered.map((plan) => plan.slug)).toEqual(['team', 'free', 'pro']);
    expect(ordered.at(-1)).toBe(promoted);
    expect(ordered.indexOf(demoted)).toBeLessThan(ordered.indexOf(promoted));
    expect(ordered.slice(0, -1).every((plan) => !plan.isDefault)).toBe(true);
    // Relative order of the non-default rows is preserved, input untouched.
    expect(ordered.slice(0, -1)).toEqual([other, demoted]);
    expect(input).toEqual([promoted, other, demoted]);
  });

  it('keeps an already-ordered or default-free batch as given', () => {
    const [free, pro] = PLAN_SEED;
    expect(orderPlansForSave([free!, pro!])).toEqual([pro, free]);
    expect(orderPlansForSave([pro!])).toEqual([pro]);
    expect(orderPlansForSave([])).toEqual([]);
  });
});

/**
 * Minimal reader for the seed INSERTs in migration 0005: enough SQL to
 * recover the inserted values (quoted strings, numbers, booleans,
 * NULL, `::jsonb` literals) so the parity test compares row content,
 * not substrings. Test-only; the migration is the only input.
 */
function seedInsertRows(sql: string, table: string): Record<string, unknown>[] {
  const start = sql.indexOf(`INSERT INTO "${table}"`);
  expect(start, `seed insert for ${table}`).toBeGreaterThanOrEqual(0);
  const statement = sql.slice(
    start,
    sql.indexOf('ON CONFLICT DO NOTHING;', start),
  );
  const columns = statement
    .slice(statement.indexOf('(') + 1, statement.indexOf(')'))
    .split(',')
    .map((column) => column.trim().replaceAll('"', ''));
  const values = statement.slice(statement.indexOf('VALUES') + 'VALUES'.length);

  const tuples: string[] = [];
  let depth = 0;
  let quoted = false;
  let current = '';
  for (const char of values) {
    if (quoted) {
      current += char;
      if (char === "'") quoted = false;
    } else if (char === "'") {
      quoted = true;
      current += char;
    } else if (char === '(') {
      depth += 1;
      if (depth > 1) current += char;
    } else if (char === ')') {
      depth -= 1;
      if (depth === 0) {
        tuples.push(current);
        current = '';
      } else {
        current += char;
      }
    } else if (depth >= 1) {
      current += char;
    }
  }

  const parseValue = (raw: string): unknown => {
    const value = raw.trim().replace(/::jsonb$/, '');
    if (value === 'NULL') return null;
    if (value === 'true') return true;
    if (value === 'false') return false;
    if (/^-?\d+$/.test(value)) return Number(value);
    const unquoted = value.slice(1, -1).replaceAll("''", "'");
    return unquoted.startsWith('{') || unquoted.startsWith('[')
      ? JSON.parse(unquoted)
      : unquoted;
  };

  return tuples.map((tuple) => {
    const fields: string[] = [];
    let fieldQuoted = false;
    let field = '';
    for (const char of tuple) {
      if (fieldQuoted) {
        field += char;
        if (char === "'") fieldQuoted = false;
      } else if (char === "'") {
        fieldQuoted = true;
        field += char;
      } else if (char === ',') {
        fields.push(field);
        field = '';
      } else {
        field += char;
      }
    }
    fields.push(field);
    expect(fields).toHaveLength(columns.length);
    return Object.fromEntries(
      columns.map((column, index) => [column, parseValue(fields[index]!)]),
    );
  });
}

describe('migration 0005 seed parity', () => {
  const sql = readFileSync(
    new URL('../migrations/0005_plans_overrides.sql', import.meta.url),
    'utf8',
  );

  it('inserts the exact PLAN_SEED rows, content included', () => {
    // Full row content — limits, features, is_default, sort_order and
    // the rest — so editing a seeded value in the SQL (or in PLAN_SEED)
    // without the other side fails here, not on a fresh database.
    expect(seedInsertRows(sql, 'plans')).toEqual(
      PLAN_SEED.map((plan) => ({
        id: plan.id,
        created_at: plan.createdAt,
        updated_at: plan.updatedAt,
        deleted_at: plan.deletedAt,
        slug: plan.slug,
        name: plan.name,
        description: plan.description,
        is_default: plan.isDefault,
        is_active: plan.isActive,
        sort_order: plan.sortOrder,
        features: plan.features,
        limits: plan.limits,
      })),
    );
  });

  it('seeds the singleton config row at the seed version', () => {
    expect(seedInsertRows(sql, 'entitlements_config')).toEqual([
      {
        id: 1,
        version: PLAN_SEED_VERSION,
        updated_at: PLAN_SEED[0]!.createdAt,
      },
    ]);
    // The singleton guard the Drizzle schema mirrors with CHECK(id = 1).
    expect(sql).toContain('CHECK ("id" = 1)');
    // Re-running the migration must never overwrite an admin edit.
    expect(sql.match(/ON CONFLICT DO NOTHING/g)).toHaveLength(2);
  });
});
