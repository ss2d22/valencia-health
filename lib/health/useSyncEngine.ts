import { useState, useCallback, useEffect, useRef } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import {
  syncHealthData,
  syncHealthDataRange,
  uploadPendingData,
  getSyncStatus,
  updateLastSyncTimestamp,
  type SyncResult,
} from './syncEngine';
import { useAuth } from '@/lib/supabase/AuthProvider';
import { getDatabase } from '@/lib/database';

interface UseSyncEngineOptions {
  duelId?: string;
  autoInitialSync?: boolean;
}

export function useSyncEngine(options: UseSyncEngineOptions = {}) {
  const { duelId, autoInitialSync = false } = options;
  const { user } = useAuth();
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSync, setLastSync] = useState<Date | null>(null);
  const [pendingItems, setPendingItems] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [initialSyncComplete, setInitialSyncComplete] = useState(false);
  const [syncProgress, setSyncProgress] = useState<{ current: number; total: number } | null>(null);
  const initialSyncTriggeredRef = useRef(false);

  useEffect(() => {
    loadSyncStatus();
    checkInitialSyncStatus();
  }, []);

  /**
   * Auto-sync when app comes to foreground
   * Note: We only refresh sync status here, not auto-sync data
   * because the component using this hook manages syncing with proper duelId
   */
  useEffect(() => {
    const handleAppStateChange = (nextAppState: AppStateStatus) => {
      if (nextAppState === 'active') {
        // App came to foreground - refresh sync status
        loadSyncStatus();
      }
    };

    const subscription = AppState.addEventListener('change', handleAppStateChange);

    return () => {
      subscription.remove();
    };
  }, []);

  /**
   * Load sync status from database
   */
  const loadSyncStatus = async () => {
    try {
      const status = await getSyncStatus();
      setLastSync(status.lastSync);
      setPendingItems(status.pendingItems);
    } catch (err) {
      console.error('[useSyncEngine] Error loading sync status:', err);
    }
  };

  /**
   * Check if initial sync has been completed
   */
  const checkInitialSyncStatus = async () => {
    try {
      const db = getDatabase();
      const initialSyncDone = await db.getMetadata('initial_sync_complete');
      setInitialSyncComplete(initialSyncDone === 'true');
    } catch (err) {
      console.error('[useSyncEngine] Error checking initial sync status:', err);
    }
  };

  /**
   * Perform initial sync of last 30 days of health data
   * This should be called once when the user first sets up the app
   */
  const performInitialSync = useCallback(
    async (days: number = 30): Promise<SyncResult[]> => {
      if (!user) {
        throw new Error('User not authenticated');
      }

      setIsSyncing(true);
      setError(null);
      setSyncProgress({ current: 0, total: days });

      try {
        const results: SyncResult[] = [];

        // Sync day by day to show progress
        for (let i = days - 1; i >= 0; i--) {
          const date = new Date();
          date.setDate(date.getDate() - i);

          setSyncProgress({ current: days - i, total: days });

          const result = await syncHealthData({
            userId: user.id,
            duelId,
            date,
            forceRefresh: false, // Don't overwrite existing data
          });

          results.push(result);
        }

        // Mark initial sync as complete
        const db = getDatabase();
        await db.setMetadata('initial_sync_complete', 'true');
        setInitialSyncComplete(true);

        // Upload to Supabase
        await uploadPendingData();
        await updateLastSyncTimestamp();
        await loadSyncStatus();

        // Check for failures and log errors
        const failedResults = results.filter((r) => !r.success);
        if (failedResults.length > 0) {
          console.warn(`[useSyncEngine] ${failedResults.length} day(s) failed during initial sync`);
          // Log the first few unique errors to help debug
          const uniqueErrors = [...new Set(failedResults.map((r) => r.error))];
          uniqueErrors.slice(0, 3).forEach((err) => {
            console.error(`[useSyncEngine] Sync error: ${err}`);
          });
        }

        console.log(`[useSyncEngine] Initial sync complete: ${results.length - failedResults.length}/${results.length} days synced`);

        return results;
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Unknown error';
        setError(errorMsg);
        throw err;
      } finally {
        setIsSyncing(false);
        setSyncProgress(null);
      }
    },
    [user, duelId]
  );

  /**
   * Sync today's health data
   */
  const syncToday = useCallback(async (): Promise<SyncResult> => {
    if (!user) {
      throw new Error('User not authenticated');
    }

    setIsSyncing(true);
    setError(null);

    try {
      const result = await syncHealthData({
        userId: user.id,
        duelId,
        date: new Date(),
        forceRefresh: true,
      });

      if (!result.success) {
        setError(result.error || 'Sync failed');
      } else {
        // Upload to Supabase
        await uploadPendingData();
        await updateLastSyncTimestamp();
        await loadSyncStatus();
      }

      return result;
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Unknown error';
      setError(errorMsg);
      throw err;
    } finally {
      setIsSyncing(false);
    }
  }, [user, duelId]);

  /**
   * Sync specific date
   */
  const syncDate = useCallback(
    async (date: Date): Promise<SyncResult> => {
      if (!user) {
        throw new Error('User not authenticated');
      }

      setIsSyncing(true);
      setError(null);

      try {
        const result = await syncHealthData({
          userId: user.id,
          duelId,
          date,
          forceRefresh: true,
        });

        if (!result.success) {
          setError(result.error || 'Sync failed');
        } else {
          await uploadPendingData();
          await updateLastSyncTimestamp();
          await loadSyncStatus();
        }

        return result;
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Unknown error';
        setError(errorMsg);
        throw err;
      } finally {
        setIsSyncing(false);
      }
    },
    [user, duelId]
  );

  /**
   * Sync last N days
   */
  const syncLastDays = useCallback(
    async (days: number): Promise<SyncResult[]> => {
      if (!user) {
        throw new Error('User not authenticated');
      }

      setIsSyncing(true);
      setError(null);

      try {
        const endDate = new Date();
        const startDate = new Date();
        startDate.setDate(startDate.getDate() - days);

        const results = await syncHealthDataRange(user.id, duelId, startDate, endDate);

        // Check if any failed
        const failedResults = results.filter((r) => !r.success);
        if (failedResults.length > 0) {
          setError(`${failedResults.length} day(s) failed to sync`);
        } else {
          // Upload to Supabase
          await uploadPendingData();
          await updateLastSyncTimestamp();
          await loadSyncStatus();
        }

        return results;
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Unknown error';
        setError(errorMsg);
        throw err;
      } finally {
        setIsSyncing(false);
      }
    },
    [user, duelId]
  );

  /**
   * Sync last 7 days
   */
  const syncLastWeek = useCallback(async () => {
    return syncLastDays(7);
  }, [syncLastDays]);

  /**
   * Sync last 28 days (for baseline calculation)
   */
  const syncLast28Days = useCallback(async () => {
    return syncLastDays(28);
  }, [syncLastDays]);

  /**
   * Upload pending data to Supabase
   */
  const uploadPending = useCallback(async () => {
    setIsSyncing(true);
    setError(null);

    try {
      const result = await uploadPendingData();

      if (!result.success) {
        setError(`${result.failed} item(s) failed to upload`);
      } else {
        await updateLastSyncTimestamp();
        await loadSyncStatus();
      }

      return result;
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Unknown error';
      setError(errorMsg);
      throw err;
    } finally {
      setIsSyncing(false);
    }
  }, []);

  /**
   * Clear local data and re-sync from scratch
   * Use this when data needs to be recalculated (e.g., after algorithm updates)
   */
  const resetAndResync = useCallback(
    async (days: number = 30): Promise<SyncResult[]> => {
      if (!user) {
        throw new Error('User not authenticated');
      }

      setIsSyncing(true);
      setError(null);
      setSyncProgress({ current: 0, total: days });

      try {
        // Clear the initial sync flag to force re-sync
        const db = getDatabase();
        await db.setMetadata('initial_sync_complete', 'false');
        setInitialSyncComplete(false);
        initialSyncTriggeredRef.current = false;

        console.log('[useSyncEngine] Cleared sync status, starting fresh sync...');

        // Perform initial sync with force refresh
        const results: SyncResult[] = [];

        for (let i = days - 1; i >= 0; i--) {
          const date = new Date();
          date.setDate(date.getDate() - i);

          setSyncProgress({ current: days - i, total: days });

          const result = await syncHealthData({
            userId: user.id,
            duelId,
            date,
            forceRefresh: true, // Force overwrite existing data
          });

          results.push(result);
        }

        // Mark initial sync as complete
        await db.setMetadata('initial_sync_complete', 'true');
        setInitialSyncComplete(true);

        // Upload to Supabase
        await uploadPendingData();
        await updateLastSyncTimestamp();
        await loadSyncStatus();

        const failedResults = results.filter((r) => !r.success);
        console.log(`[useSyncEngine] Reset and resync complete: ${results.length - failedResults.length}/${results.length} days synced`);

        return results;
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Unknown error';
        setError(errorMsg);
        throw err;
      } finally {
        setIsSyncing(false);
        setSyncProgress(null);
      }
    },
    [user, duelId]
  );

  /**
   * Auto-trigger initial sync if enabled and not yet done
   */
  useEffect(() => {
    if (
      autoInitialSync &&
      user &&
      !initialSyncComplete &&
      !isSyncing &&
      !initialSyncTriggeredRef.current
    ) {
      // Check if we need to do initial sync
      const doInitialSync = async () => {
        const db = getDatabase();
        const syncDone = await db.getMetadata('initial_sync_complete');

        if (syncDone !== 'true') {
          initialSyncTriggeredRef.current = true;
          console.log('[useSyncEngine] Starting automatic initial sync...');
          try {
            await performInitialSync(30);
          } catch (err) {
            console.error('[useSyncEngine] Auto initial sync failed:', err);
          }
        }
      };

      doInitialSync();
    }
  }, [autoInitialSync, user, initialSyncComplete, isSyncing, performInitialSync]);

  return {
    // Functions
    syncToday,
    syncDate,
    syncLastDays,
    syncLastWeek,
    syncLast28Days,
    performInitialSync,
    resetAndResync,
    uploadPending,
    refreshStatus: loadSyncStatus,

    // State
    isSyncing,
    lastSync,
    pendingItems,
    error,
    initialSyncComplete,
    syncProgress,
  };
}
