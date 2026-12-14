import { EmptyState, EMPTY_STATES } from '../../src/features/app-shell/empty-state';

export default function Screen() {
  return <EmptyState copy={EMPTY_STATES.exercises} />;
}
