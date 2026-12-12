/**
 * History feature module (books apps/web/src/features pattern):
 * lib/ history semantics over the workouts domain logic, components/
 * pure views, screens/ container. Routes in app/ stay thin
 * re-exports; import the feature from here.
 */
export { default as HistoryScreen } from './screens/history-screen';
export { HistoryDetailView } from './components/history-detail-view';
export { HistoryListView } from './components/history-list-view';
export {
  historyEntries,
  historyEntryFor,
  type HistoryEntry,
} from './lib/history';
