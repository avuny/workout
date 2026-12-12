import { useEffect, useState } from 'react';
import RoutineListView, {
  type RoutineListCopy,
} from '../components/routine-list-view';
import {
  canCreateRoutine,
  summarizeRoutine,
  type RoutineSummary,
} from '../lib/routine';
import {
  createInMemoryRoutineRepository,
  type RoutineRepository,
} from '../lib/repository';

const COPY: RoutineListCopy = {
  title: 'Routines',
  loading: 'Loading routines…',
  emptyTitle: 'No routines yet',
  emptyBody: 'Create a routine once, then start workouts from it.',
  create: 'Create routine',
  start: 'Start workout',
  edit: 'Edit',
  limitReached: 'Routine limit reached. Upgrade to create more routines.',
  exerciseCount: (count) =>
    `${count} ${count === 1 ? 'exercise' : 'exercises'}`,
  setCount: (count) => `${count} ${count === 1 ? 'set' : 'sets'}`,
};

export interface RoutinesScreenProps {
  repository?: RoutineRepository;
  /** Signed-in owner, or null for guest-local (default). */
  ownerUserId?: string | null;
  exerciseNamesById?: Readonly<Record<string, string>>;
  limits?: Readonly<Partial<Record<string, number>>>;
  onCreate?: () => void;
  onStart?: (routineId: string) => void;
  onEdit?: (routineId: string) => void;
}

/**
 * Container: owns data and error state, exposes callbacks; routes
 * decide navigation. Reads locally only, never the network. The
 * default repository is the interim in-memory one until the
 * allocated migration lands the SQLite implementation.
 */
export default function RoutinesScreen(props: RoutinesScreenProps) {
  const [repository] = useState(
    () => props.repository ?? createInMemoryRoutineRepository(),
  );
  const [routines, setRoutines] = useState<RoutineSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    repository
      .list(props.ownerUserId ?? null)
      .then((rows) => {
        if (cancelled) return;
        setRoutines(
          rows.map((routine) =>
            summarizeRoutine(routine, props.exerciseNamesById ?? {}),
          ),
        );
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setError('Routines could not be loaded from this device.');
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [repository, props.exerciseNamesById, props.ownerUserId]);

  return (
    <RoutineListView
      canCreate={canCreateRoutine(routines.length, props.limits).allowed}
      copy={COPY}
      error={error}
      loading={loading}
      onCreate={() => props.onCreate?.()}
      onEdit={(routineId) => props.onEdit?.(routineId)}
      onStart={(routineId) => props.onStart?.(routineId)}
      routines={routines}
    />
  );
}
