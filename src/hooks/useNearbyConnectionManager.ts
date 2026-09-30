import { useState, useCallback, useRef } from 'react';
import { Platform, Alert } from 'react-native';
import { getNearbyConnections } from '../utils/webNearbyStub';
import { SyncService } from '../database/services/SyncService.web';

// Conditional import for native permissions
let PERMISSIONS: any, RESULTS: any, checkMultiple: any, requestMultiple: any;
if (Platform.OS !== 'web') {
  const Permissions = require('react-native-permissions');
  PERMISSIONS = Permissions.PERMISSIONS;
  RESULTS = Permissions.RESULTS;
  checkMultiple = Permissions.checkMultiple;
  requestMultiple = Permissions.requestMultiple;
}

export interface NearbyConnectionManagerRef {
  connectToPeer: (peerId: string) => void;
  disconnect: () => void;
  sendTestMessage: () => void;
}

export interface UseNearbyConnectionManagerReturn {
  connectionStatus: string;
  nearbyPeers: { peerId: string; name: string }[];
  isSyncing: boolean;
  hasSynced: boolean;
  syncSession: any; // SyncSession from SyncService
  startDiscovery: () => void;
  stopDiscovery: () => void;
  connectToPeer: (peerId: string) => void;
  disconnect: () => void;
  sendTestMessage: () => void;
  startSync: (peerId: string) => Promise<void>;
  requestPermissions: () => Promise<boolean>;
}

export function useNearbyConnectionManager(): UseNearbyConnectionManagerReturn {
  const [connectionStatus, setConnectionStatus] = useState('disconnected');
  const [nearbyPeers, setNearbyPeers] = useState<{ peerId: string; name: string }[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);
  const [hasSynced, setHasSynced] = useState(false);
  const [syncSession, setSyncSession] = useState<any>(null);
  const nearbyConnectionsRef = useRef<any>(null);
  const syncServiceRef = useRef<SyncService | null>(null);

  const requestPermissions = useCallback(async (): Promise<boolean> => {
    if (Platform.OS === 'web') {
      return true;
    }

    try {
      const status = await checkMultiple([
        PERMISSIONS.ANDROID.BLUETOOTH_ADVERTISE,
        PERMISSIONS.ANDROID.BLUETOOTH_CONNECT,
        PERMISSIONS.ANDROID.BLUETOOTH_SCAN,
        PERMISSIONS.ANDROID.ACCESS_FINE_LOCATION,
        PERMISSIONS.ANDROID.ACCESS_COARSE_LOCATION,
        PERMISSIONS.ANDROID.NEARBY_WIFI_DEVICES,
      ]);

      const permissionsToRequest = Object.entries(status)
        .filter(([_, result]) => result !== RESULTS.GRANTED)
        .map(([permission]) => permission);

      if (permissionsToRequest.length > 0) {
        const requestStatus = await requestMultiple(permissionsToRequest);
        const allGranted = Object.values(requestStatus).every(
          (result) => result === RESULTS.GRANTED
        );

        if (!allGranted) {
          Alert.alert(
            'Permissions Required',
            'This app requires Bluetooth and location permissions to function properly.'
          );
          return false;
        }
      }

      return true;
    } catch (error) {
      console.error('Error requesting permissions:', error);
      return false;
    }
  }, []);

  const startDiscovery = useCallback(async () => {
    const hasPermissions = await requestPermissions();
    if (!hasPermissions) return;

    try {
      setConnectionStatus('discovering');

      // Initialize SyncService if not already done
      if (!syncServiceRef.current) {
        syncServiceRef.current = SyncService.getInstance();
        await syncServiceRef.current.initialize('demo-user'); // Would use actual user ID
      }

      if (Platform.OS === 'web') {
        const nearbyConnections = getNearbyConnections();
        nearbyConnectionsRef.current = nearbyConnections;

        // Simulate finding peers for web
        setTimeout(() => {
          setNearbyPeers([
            { peerId: 'peer1', name: 'Test Device 1' },
            { peerId: 'peer2', name: 'Test Device 2' },
          ]);
        }, 2000);
      } else {
        // Native implementation would go here
        console.log('Starting native discovery...');
      }
    } catch (error) {
      console.error('Error starting discovery:', error);
      setConnectionStatus('disconnected');
    }
  }, [requestPermissions]);

  const stopDiscovery = useCallback(() => {
    setConnectionStatus('disconnected');
    setNearbyPeers([]);
  }, []);

  const connectToPeer = useCallback((peerId: string) => {
    setConnectionStatus('connecting');
    // Simulate connection
    setTimeout(() => {
      setConnectionStatus('connected');
    }, 1000);
  }, []);

  const disconnect = useCallback(() => {
    setConnectionStatus('disconnected');
    setIsSyncing(false);
  }, []);

  const sendTestMessage = useCallback(() => {
    if (connectionStatus === 'connected') {
      setIsSyncing(true);
      // Simulate sync process
      setTimeout(() => {
        setIsSyncing(false);
        setHasSynced(true);
        Alert.alert('Success', 'Test message sent successfully!');
      }, 2000);
    } else {
      Alert.alert('Error', 'Please connect to a device first');
    }
  }, [connectionStatus]);

  const startSync = useCallback(async (peerId: string) => {
    if (!syncServiceRef.current) {
      Alert.alert('Error', 'Sync service not initialized. Please start discovery first.');
      return;
    }

    try {
      setIsSyncing(true);
      setSyncSession(null);

      // Start the actual sync process
      await syncServiceRef.current.syncWithPeer(peerId);

      // Update sync session state from SyncService
      const session = syncServiceRef.current.getCurrentSession();
      if (session) {
        setSyncSession(session);
      }

      setHasSynced(true);
      Alert.alert('Success', 'Sync completed successfully!');

    } catch (error) {
      console.error('Sync failed:', error);
      const errorMessage = error instanceof Error ? error.message : 'Sync failed';
      Alert.alert('Sync Failed', errorMessage);
    } finally {
      setIsSyncing(false);
    }
  }, []);

  return {
    connectionStatus,
    nearbyPeers,
    isSyncing,
    hasSynced,
    syncSession,
    startDiscovery,
    stopDiscovery,
    connectToPeer,
    disconnect,
    sendTestMessage,
    startSync,
    requestPermissions,
  };
}