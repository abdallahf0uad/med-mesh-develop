import { useState, useCallback, useEffect } from 'react';
import { Alert } from 'react-native';
import { SyncService } from '../database/services/SyncService.web';

export interface UseSyncReturn {
  isSyncing: boolean;
  syncError: string | null;
  lastSyncTime: Date | null;
  syncSession: any; // SyncSession from SyncService
  syncWithPeer: (peerId: string) => Promise<void>;
  getSyncStatus: () => Promise<{
    pendingOperations: number;
    lastSyncTime: Date | null;
    isActive: boolean;
  }>;
  initializeSync: (userId: string) => Promise<void>;
}

export function useSync(): UseSyncReturn {
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncTime, setLastSyncTime] = useState<Date | null>(null);
  const [syncSession, setSyncSession] = useState<any>(null);
  const [isInitialized, setIsInitialized] = useState(false);

  const syncService = SyncService.getInstance();

  // Initialize sync service with user ID
  const initializeSync = useCallback(async (userId: string) => {
    try {
      await syncService.initialize(userId);
      setIsInitialized(true);
      setSyncError(null);
      console.log('Sync service initialized for user:', userId);
    } catch (error) {
      console.error('Failed to initialize sync service:', error);
      const errorMessage = error instanceof Error ? error.message : 'Initialization failed';
      setSyncError(errorMessage);
      Alert.alert('Sync Initialization Failed', errorMessage);
    }
  }, [syncService]);

  const syncWithPeer = useCallback(async (peerId: string) => {
    if (!isInitialized) {
      const errorMessage = 'Sync service not initialized. Call initializeSync first.';
      setSyncError(errorMessage);
      Alert.alert('Sync Failed', errorMessage);
      return;
    }

    try {
      setIsSyncing(true);
      setSyncError(null);
      setSyncSession(null);

      await syncService.syncWithPeer(peerId);
      setLastSyncTime(new Date());

      // Update sync session from service
      const session = syncService.getCurrentSession();
      if (session) {
        setSyncSession(session);
      }

      Alert.alert('Success', 'Sync completed successfully!');
    } catch (error) {
      console.error('Sync failed:', error);
      const errorMessage = error instanceof Error ? error.message : 'Sync failed';
      setSyncError(errorMessage);
      Alert.alert('Sync Failed', errorMessage);
    } finally {
      setIsSyncing(false);
    }
  }, [syncService, isInitialized]);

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

  // Monitor sync session changes
  useEffect(() => {
    const interval = setInterval(() => {
      const session = syncService.getCurrentSession();
      if (session && (!syncSession || session.status !== syncSession.status)) {
        setSyncSession(session);

        // Update last sync time when session completes
        if (session.status === 'completed' && !lastSyncTime) {
          setLastSyncTime(new Date());
        }

        // Handle failed sessions
        if (session.status === 'failed' && session.error) {
          setSyncError(session.error);
        }
      }
    }, 1000); // Check every second

    return () => clearInterval(interval);
  }, [syncService, syncSession, lastSyncTime]);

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