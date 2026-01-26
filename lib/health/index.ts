/**
 * Health module exports
 * Sync engine, hooks, and utilities
 */

export {
  syncHealthData,
  syncHealthDataRange,
  uploadPendingData,
  requestBaselineCalculation,
  getSyncStatus,
  setSyncEnabled,
  updateLastSyncTimestamp,
  type SyncOptions,
  type SyncResult,
} from './syncEngine';

export { useSyncEngine } from './useSyncEngine';
