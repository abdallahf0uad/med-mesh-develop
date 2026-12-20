import { useState, useCallback } from 'react';
import { Alert } from 'react-native';
import { SyncService } from '../sync/SyncService';
import type { SyncSession } from '../sync/types';

export interface UseSyncReturn {
  isSyncing: boolean;
  syncError: string | null;
  lastSyncTime: Date | null;
  syncSession: SyncSession | null;
  syncWithPeer: (peerId: string) => Promise<boolean>;
  getSyncStatus: () => Promise<{
    pendingOperations: number;
    lastSyncTime: Date | null;
    isActive: boolean;
  }>;
  initializeSync: (userId: string) => Promise<void>;
}

function isOffline(): boolean {
  try {
    return typeof navigator !== 'undefined' && navigator.onLine === false;
  } catch {
    return false;
  }
}

/**
 * Shared guard across every `useSync` instance. A second start is ignored, and
 * logout can cancel the single active handle through `cancelSync()`.
 */
const syncState = { syncing: false };

export function cancelSync(): void {
  syncState.syncing = false;
  SyncService.getInstance().cancelSync();
}

/**
 * Peer-to-peer sync entry point.
 *
 * - `syncWithPeer` guards against a double start while one is running.
 * - It skips the attempt when the device is offline.
 * - The UI updates once, when the awaited sync settles.
 * - It returns true only when the sync actually completed, so callers can
 *   update `hasSynced`/badges without guessing from the error state.
 */
export function useSync(): UseSyncReturn {
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncTime, setLastSyncTime] = useState<Date | null>(null);
  const [syncSession, setSyncSession] = useState<SyncSession | null>(null);
  const [isInitialized, setIsInitialized] = useState(false);

  const syncService = SyncService.getInstance();

  const initializeSync = useCallback(
    async (userId: string) => {
      try {
        await syncService.initialize(userId);
        setIsInitialized(true);
        setSyncError(null);
        console.log('Sync service initialized for user:', userId);
      } catch (error) {
        console.error('Failed to initialize sync service:', error);
        const errorMessage =
          error instanceof Error ? error.message : 'Initialization failed';
        setSyncError(errorMessage);
        Alert.alert('Sync Initialization Failed', errorMessage);
      }
    },
    [syncService]
  );

  const syncWithPeer = useCallback(
    async (peerId: string): Promise<boolean> => {
      if (!isInitialized && !syncService.isInitialized()) {
        const errorMessage =
          'Sync service not initialized. Call initializeSync first.';
        setSyncError(errorMessage);
        Alert.alert('Sync Failed', errorMessage);
        return false;
      }

      // A second tap must not start a parallel session.
      if (syncState.syncing) {
        return false;
      }

      if (isOffline()) {
        const errorMessage =
          'No network connection. Sync will run when you are back online.';
        setSyncError(errorMessage);
        Alert.alert('Sync Skipped', errorMessage);
        return false;
      }

      syncState.syncing = true;
      setIsSyncing(true);
      setSyncError(null);
      setSyncSession(null);

      try {
        await syncService.syncWithPeer(peerId);
        setLastSyncTime(new Date());

        const session = syncService.getCurrentSession();
        if (session) {
          setSyncSession(session);
        }

        Alert.alert('Success', 'Sync completed successfully!');
        return true;
      } catch (error) {
        console.error('Sync failed:', error);
        const errorMessage = error instanceof Error ? error.message : 'Sync failed';
        setSyncError(errorMessage);
        if (errorMessage !== 'Sync cancelled') {
          Alert.alert('Sync Failed', errorMessage);
        }
        return false;
      } finally {
        syncState.syncing = false;
        setIsSyncing(false);
      }
    },
    [syncService, isInitialized]
  );

  const getSyncStatus = useCallback(async () => {
    try {
      const syncStatus = syncService.getSyncStatus();
      const pendingOperations = await syncService.getPendingOperations();

      return {
        pendingOperations: pendingOperations.length,
        lastSyncTime,
        isActive: syncStatus.isActive,
      };
    } catch (error) {
      console.error('Failed to get sync status:', error);
      return {
        pendingOperations: 0,
        lastSyncTime,
        isActive: false,
      };
    }
  }, [syncService, lastSyncTime]);

  return {
    isSyncing,
    syncError,
    lastSyncTime,
    syncSession,
    syncWithPeer,
    getSyncStatus,
    initializeSync,
  };
}
