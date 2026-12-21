/**
 * @vitest-environment jsdom
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import {
  createSqliteWorkoutRepository,
  type WorkoutsSqliteDb,
} from '../lib/sqlite-repository';

/**
 * The screen against a real SQLite file, typing the way a keyboard does
 * (#240).
 *
 * Two characters, the second fired before the first write has landed - which is
 * what a person typing "80" produces and what every test in this repo avoided
 * by awaiting each write. The field must show 80 and the store must end holding
 * 80, and both halves are asserted: a field that holds the draft while the
 * store saves something else would pass a field-only assertion, which is the
 * same class of lie as the green suite that missed the last four defects.
 */
vi.mock('react-native', () => ({
  View: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  Text: ({
    children,
    testID,
  }: {
    children?: React.ReactNode;
    testID?: string;
  }) => <span data-testid={testID}>{children}</span>,
  ScrollView: ({
    children,
    keyboardShouldPersistTaps,
  }: {
    children?: React.ReactNode;
    keyboardShouldPersistTaps?: string;
  }) => <div data-persist-taps={keyboardShouldPersistTaps}>{children}</div>,
  FlatList: ({
    data,
    keyExtractor,
    renderItem,
  }: {
    data: readonly unknown[];
    keyExtractor: (item: never) => string;
    renderItem: (info: { item: never }) => React.ReactNode;
  }) => (
    <div>
      {data.map((item) => (
        <div key={keyExtractor(item as never)}>
          {renderItem({ item: item as never })}
        </div>
      ))}
    </div>
  ),
  TextInput: (props: {
    testID?: string;
    accessibilityLabel?: string;
    placeholder?: string;
    value?: string;
    onChangeText?: (value: string) => void;
    onBlur?: () => void;
  }) => (
    <input
      data-testid={props.testID}
      aria-label={props.accessibilityLabel}
      placeholder={props.placeholder}
      value={props.value ?? ''}
      onChange={(event) => props.onChangeText?.(event.target.value)}
      onBlur={() => props.onBlur?.()}
    />
  ),
  Pressable: (props: {
    children?: React.ReactNode;
    disabled?: boolean;
    onPress?: () => void;
    testID?: string;
  }) => (
    // testID is forwarded: without it no pressable control in this file can be
    // found by its id, which is how a screen test passes while never pressing
    // the control it claims to test.
    <button
      data-testid={props.testID}
      disabled={props.disabled}
      onClick={props.onPress}
    >
      {props.children}
    </button>
  ),
  StyleSheet: { create: (styles: unknown) => styles },
}));
vi.mock('../../auth', () => ({
  loadLocalSession: vi.fn(async () => null),
}));
vi.mock('../lib/local-repository', () => ({
  getLocalWorkoutRepository: vi.fn(),
}));
vi.mock('../../../entitlements/local', () => ({
  getLocalEntitlementStore: vi.fn(),
  loadEffectiveEntitlements: vi.fn(),
  refreshEntitlementsOnLaunch: vi.fn(),
}));

// jsdom's environment cannot bundle `node:sqlite` (it is newer than Vite's
// builtin list), so the engine is required at runtime instead of imported.
const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as {
  DatabaseSync: new (
    path: string,
  ) => InstanceType<typeof import('node:sqlite').DatabaseSync>;
};

const { default: WorkoutScreen } = await import('./workout-screen');

const BENCH_ID = '11111111-1111-4111-8111-111111111111';
const T0 = '2026-12-19T09:00:00.000Z';
const dir = mkdtempSync(join(tmpdir(), 'workout-screen-sqlite-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

function adapter(db: InstanceType<typeof DatabaseSync>): WorkoutsSqliteDb {
  return {
    async execAsync(sql) {
      db.exec(sql);
    },
    async runAsync(sql, params) {
      return db.prepare(sql).run(...(params as never[]));
    },
    async getAllAsync<T>(sql: string, params: readonly unknown[] = []) {
      return db.prepare(sql).all(...(params as never[])) as T[];
    },
    async getFirstAsync<T>(sql: string, params: readonly unknown[] = []) {
      return (
        (db.prepare(sql).get(...(params as never[])) as T | undefined) ?? null
      );
    },
    async withTransactionAsync(task) {
      db.exec('BEGIN;');
      try {
        await task(adapter(db));
        db.exec('COMMIT;');
      } catch (error) {
        db.exec('ROLLBACK;');
        throw error;
      }
    },
  };
}

/** The v4 exercises table this store joins, with one barbell exercise. */
function seedExercises(db: InstanceType<typeof DatabaseSync>) {
  db.exec(
    `CREATE TABLE IF NOT EXISTS exercises (
       id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL,
       equipment TEXT NOT NULL, primary_muscle TEXT NOT NULL,
       secondary_muscles TEXT NOT NULL DEFAULT '[]',
       exercise_type TEXT NOT NULL, asset_url TEXT,
       is_custom INTEGER NOT NULL DEFAULT 0, owner_user_id TEXT,
       created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
       deleted_at TEXT, catalog_version INTEGER NOT NULL DEFAULT 0
     );`,
  );
  db.prepare(
    `INSERT INTO exercises VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0);`,
  ).run(
    BENCH_ID,
    'Bench Press',
    'barbell',
    'chest',
    '[]',
    'weight-reps',
    null,
    0,
    null,
    T0,
    T0,
    null,
  );
}

async function activeSession() {
  const file = join(dir, `workout-${Math.random().toString(36).slice(2)}.db`);
  const db = new DatabaseSync(file);
  db.exec('PRAGMA foreign_keys = ON;');
  seedExercises(db);
  const repository = createSqliteWorkoutRepository(adapter(db));
  await repository.ensureSchema();
  const started = await repository.startWorkout(null);
  const withEntry = await repository.addExercise(started.workout.id, BENCH_ID);
  const entryId = withEntry.exercises[0].workoutExercise.id;
  const withSet = await repository.addSet(started.workout.id, entryId, {
    weightKg: 60,
    reps: 8,
  });
  return {
    db,
    repository,
    workoutId: started.workout.id,
    setId: withSet.exercises[0].sets[0].id,
  };
}

afterEach(cleanup);

/** Every console.log line the render produced, in order. */
let logs: string[] = [];
beforeEach(() => {
  logs = [];
  vi.spyOn(console, 'log').mockImplementation((...args: unknown[]) => {
    logs.push(args.map(String).join(' '));
  });
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe('a store-backed field on a real database', () => {
  it('shows the last character typed and saves it, with the writes unawaited', async () => {
    const { db, repository, workoutId } = await activeSession();
    render(
      <WorkoutScreen
        repository={repository}
        pickerSource={repository}
        ownerUserId={null}
        entitlements={null}
        locale="en"
      />,
    );

    const field = await screen.findByTestId('workout-set-0-0-weightKg');
    expect((field as HTMLInputElement).value).toBe('60');

    // The log the capture leg now reads is derived here, from the same summary
    // and the same strings the strip draws (#240). If those two can drift the
    // log can pass while the screen is wrong, which is the defect shape of the
    // whole day - so the assertion is that they agree, not that a line exists.
    const logged = logs
      .filter((line) => line.startsWith('[workout] strip:'))
      .at(-1);
    expect(logged).toBe(
      `[workout] strip: sets=${screen.getByTestId('workout-strip-sets').textContent} volume=${screen.getByTestId('workout-strip-volume').textContent}`,
    );

    // Two keystrokes, the second before the first write has landed.
    fireEvent.change(field, { target: { value: '8' } });
    fireEvent.change(field, { target: { value: '80' } });

    expect((field as HTMLInputElement).value).toBe('80');

    await waitFor(async () => {
      const saved = await repository.getWorkout(workoutId);
      expect(saved?.exercises[0].sets[0].weightKg).toBe(80);
    });

    db.close();
  });

  it('keeps taps alive while the keyboard is up', async () => {
    // Default ScrollView behaviour is keyboardShouldPersistTaps="never": the
    // first tap after typing is eaten by the keyboard dismissing itself, so
    // Complete set and Add set do nothing and the user taps again (#240). The
    // harness retried those taps for weeks, which is why it read as a harness
    // quirk rather than a person pressing a button that does not answer.
    const { db, repository } = await activeSession();
    const { container } = render(
      <WorkoutScreen
        repository={repository}
        pickerSource={repository}
        ownerUserId={null}
        entitlements={null}
        locale="en"
      />,
    );

    await screen.findByTestId('workout-set-0-0-weightKg');
    expect(
      container
        .querySelector('[data-persist-taps]')
        ?.getAttribute('data-persist-taps'),
    ).toBe('handled');

    db.close();
  });
  // #266's own body admits this one: "the finish, the session closing ... proven
  // by frame only, not by a green assertion". A frame shows a screen existed, not
  // that the tap finished the workout.
  it('finishes the session on one tap and hands back the finished workout', async () => {
    const { db, repository, workoutId } = await activeSession();
    const onFinished = vi.fn();
    render(
      <WorkoutScreen
        repository={repository}
        pickerSource={repository}
        ownerUserId={null}
        entitlements={null}
        locale="en"
        onFinished={onFinished}
      />,
    );

    fireEvent.click(await screen.findByTestId('workout-finish'));

    await waitFor(() => expect(onFinished).toHaveBeenCalledTimes(1));
    const detail = onFinished.mock.calls[0][0];
    expect(detail.workout.id).toBe(workoutId);
    expect(detail.workout.status).toBe('finished');
    expect(detail.workout.finishedAt).not.toBeNull();

    // The store, not only the callback: a finished status that never reached
    // the row would show a closed screen over a session still open.
    const saved = await repository.getWorkout(workoutId);
    expect(saved?.workout.status).toBe('finished');
    expect(saved?.workout.finishedAt).not.toBeNull();
    expect(saved?.exercises[0].sets[0]).toMatchObject({ weightKg: 60, reps: 8 });

    db.close();
  });
});
