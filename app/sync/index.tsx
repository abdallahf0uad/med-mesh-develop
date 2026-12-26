import { Fonts } from '../../constants/Fonts';
import React, { useEffect } from 'react';
import { ActivityIndicator, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useNearbyConnection } from '../../context/NearbyConnectionContext';
import { useAuth } from '../../src/context/AuthContext';
import { useSync } from '../../src/hooks/useSync';
import { BackButton } from '../../components/BackButton';

// Fallback used on web, where the nearby-connection provider is not mounted.
const useNearbyConnectionFallback = () => ({
  nearbyPeers: [] as { peerId: string; name: string }[],
  connectedPeer: null as { peerId: string; name: string } | null,
  connectionStatus: 'disconnected',
  isSyncing: false,
  hasSynced: false,
  connectToPeer: (_peerId: string) => {},
  disconnect: () => {},
  startSyncing: () => {},
  stopSyncing: () => {},
  setHasSynced: (_synced: boolean) => {},
});

const useConnection = Platform.OS === 'web' ? useNearbyConnectionFallback : useNearbyConnection;

export default function SyncScreen() {
  const {
    nearbyPeers,
    connectedPeer,
    connectionStatus,
    connectToPeer,
    disconnect,
    hasSynced,
    startSyncing,
    stopSyncing,
    setHasSynced,
  } = useConnection();
  const { userId } = useAuth();
  const {
    isSyncing: transferBusy,
    syncError,
    lastSyncTime,
    syncWithPeer,
    initializeSync,
  } = useSync();

  useEffect(() => {
    if (userId) {
      void initializeSync(userId);
    }
  }, [userId, initializeSync]);

  const handleSync = async () => {
    if (!connectedPeer || transferBusy) return;
    startSyncing();
    try {
      const completed = await syncWithPeer(connectedPeer.peerId);
      if (completed) {
        setHasSynced(true);
      }
    } finally {
      stopSyncing();
    }
  };

  const syncStatusText = transferBusy
    ? 'Syncing patient and medical record data...'
    : lastSyncTime
      ? `Last sync: ${lastSyncTime.toLocaleTimeString()}`
      : hasSynced
        ? 'Last sync completed'
        : 'Not synced yet';

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Sync with Patient</Text>
        <BackButton />
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Status Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Connection Status</Text>
          <View style={[styles.statusCard, { backgroundColor: connectedPeer ? '#16A085' : '#5A7378' }]}>
            <Text style={styles.statusText}>
              {connectedPeer ? `Connected to ${connectedPeer.name}` : `Not Connected (${connectionStatus})`}
            </Text>
          </View>
        </View>

        {/* Medical Record Sync Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Medical Record Sync</Text>
          <Text style={styles.description}>
            Exchange patients and medical records with the connected device. Both devices store
            the same records locally, so the app keeps working offline afterwards.
          </Text>
          <TouchableOpacity
            style={[
              styles.syncNowButton,
              (!connectedPeer || transferBusy) && styles.disabledButton,
            ]}
            onPress={handleSync}
            disabled={!connectedPeer || transferBusy}
          >
            {transferBusy && <ActivityIndicator size="small" color="#ffffff" style={styles.syncSpinner} />}
            <Text style={styles.actionButtonText}>
              {transferBusy ? 'Syncing...' : 'Sync Now'}
            </Text>
          </TouchableOpacity>
          <Text style={styles.syncStatusText}>{syncStatusText}</Text>
          {syncError ? <Text style={styles.errorText}>{syncError}</Text> : null}
        </View>

        {/* Nearby Devices Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Nearby Devices</Text>
          <Text style={styles.description}>
            Devices running MedMesh and discoverable over the local connection are listed here.
          </Text>

          {connectedPeer && (
            <View style={styles.connectedRow}>
              <View style={styles.peerInfo}>
                <Text style={styles.peerName}>{connectedPeer.name}</Text>
                <Text style={styles.peerId}>{connectedPeer.peerId}</Text>
              </View>
              <TouchableOpacity style={[styles.actionButton, styles.disconnectButton]} onPress={disconnect}>
                <Text style={styles.actionButtonText}>Disconnect</Text>
              </TouchableOpacity>
            </View>
          )}

          {nearbyPeers.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyTitle}>No nearby devices found</Text>
              <Text style={styles.emptySubtitle}>
                Open MedMesh on the other device, enable Bluetooth, and keep both devices close
                together.
              </Text>
            </View>
          ) : (
            <View style={styles.peerList}>
              {nearbyPeers.map((peer) => {
                const isConnected = connectedPeer?.peerId === peer.peerId;
                return (
                  <View key={peer.peerId} style={styles.peerRow}>
                    <View style={styles.peerInfo}>
                      <Text style={styles.peerName}>{peer.name}</Text>
                      <Text style={styles.peerId}>{peer.peerId}</Text>
                    </View>
                    <TouchableOpacity
                      style={[styles.actionButton, isConnected ? styles.connectedButton : styles.connectButton]}
                      onPress={() => connectToPeer(peer.peerId)}
                      disabled={isConnected}
                    >
                      <Text style={styles.actionButtonText}>
                        {isConnected ? 'Connected' : 'Connect'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                );
              })}
            </View>
          )}
        </View>

        {/* Information Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>How it Works</Text>
          <View style={styles.infoList}>
            <Text style={styles.infoItem}>• Connect to a nearby device</Text>
            <Text style={styles.infoItem}>• Connection status is shown above</Text>
            <Text style={styles.infoItem}>• Tap Sync Now to exchange patients and medical records</Text>
            <Text style={styles.infoItem}>• Your password is required before this screen opens</Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F3F9F9',
  },
  header: {
    backgroundColor: '#ffffff',
    paddingTop: 60,
    paddingBottom: 16,
    paddingHorizontal: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#D6E6E8',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#12343B',
    fontFamily: Fonts.system,
  },
  placeholder: {
    width: 80,
  },
  content: {
    flex: 1,
    padding: 20,
  },
  section: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 20,
    shadowColor: '#12343B',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#D6E6E8',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#12343B',
    fontFamily: Fonts.system,
    marginBottom: 16,
  },
  statusCard: {
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  statusText: {
    fontSize: 16,
    color: '#ffffff',
    fontWeight: '600',
    fontFamily: Fonts.system,
    textAlign: 'center',
  },
  description: {
    fontSize: 14,
    color: '#5A7378',
    fontFamily: Fonts.system,
    lineHeight: 20,
    marginBottom: 20,
  },
  connectedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#E6F5F5',
    marginBottom: 16,
  },
  peerList: {
    gap: 12,
  },
  peerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#D6E6E8',
  },
  peerInfo: {
    flex: 1,
    marginRight: 12,
  },
  peerName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#12343B',
    fontFamily: Fonts.system,
    marginBottom: 4,
  },
  peerId: {
    fontSize: 12,
    color: '#5A7378',
    fontFamily: Fonts.system,
  },
  actionButton: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  syncNowButton: {
    flexDirection: 'row',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#16A085',
  },
  disabledButton: {
    backgroundColor: '#9DB4B7',
  },
  syncSpinner: {
    marginRight: 8,
  },
  syncStatusText: {
    fontSize: 14,
    color: '#5A7378',
    fontFamily: Fonts.system,
    marginTop: 12,
    textAlign: 'center',
  },
  errorText: {
    fontSize: 14,
    color: '#D64545',
    fontFamily: Fonts.system,
    marginTop: 8,
    textAlign: 'center',
  },
  connectButton: {
    backgroundColor: '#0F8B8D',
  },
  connectedButton: {
    backgroundColor: '#16A085',
  },
  disconnectButton: {
    backgroundColor: '#D64545',
  },
  actionButtonText: {
    fontSize: 14,
    color: '#ffffff',
    fontWeight: '600',
    fontFamily: Fonts.system,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 24,
    paddingHorizontal: 12,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#5A7378',
    fontFamily: Fonts.system,
    marginBottom: 8,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 14,
    color: '#5A7378',
    fontFamily: Fonts.system,
    textAlign: 'center',
    lineHeight: 20,
  },
  infoList: {
    gap: 8,
  },
  infoItem: {
    fontSize: 14,
    color: '#5A7378',
    fontFamily: Fonts.system,
    lineHeight: 20,
  },
});
