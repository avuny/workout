import { WorkoutTemplatesScreen } from '../../src/features/workout-templates';

/**
 * Workout tab route (thin): Quick start — My Templates and
 * Example Templates — mounted here on agent-020's named handoff
 * (sync #18 comment 7672264422; agent-021 notice 7672398830).
 * The container resolves the signed-in local-session owner and
 * reads the local DB only. Slice 5's active-workout container
 * (draft PR #21, unmerged on this branch's base) mounts above
 * Quick start when v5 and v6 integrate on `dev` — coordinate on
 * #18, never silently overwrite either section.
 */
export default function WorkoutScreen() {
  return <WorkoutTemplatesScreen />;
}
