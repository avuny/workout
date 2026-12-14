import { and, eq, isNull } from 'drizzle-orm';
import { getLocalDb } from '../../../db/client';
import { localExercises } from '../../../db/schema';

/**
 * Rows a guest owns locally, as claim entries. Only custom rows are the
 * guest's: catalog rows come from the server and are not theirs to claim.
 */
export async function loadGuestOwnedRows(): Promise<Array<{ id: string; updatedAt: string }>> {
  const db = await getLocalDb();
  return db
    .select({ id: localExercises.id, updatedAt: localExercises.updatedAt })
    .from(localExercises)
    .where(and(eq(localExercises.isCustom, true), isNull(localExercises.deletedAt)));
}
