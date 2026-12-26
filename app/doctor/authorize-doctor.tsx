import { Fonts } from '../../constants/Fonts';
import { useRouter } from 'expo-router';
import { ActionIcon } from '../../components/ActionIcon';
import React from 'react';
import { Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useNearbyConnection } from '../../context/NearbyConnectionContext';

// Fallback used on web, where the nearby-connection provider is not mounted.
const useNearbyConnectionFallback = () => ({
  nearbyPeers: [] as { peerId: string; name: string }[],
  connectedPeer: null as { peerId: string; name: string } | null,
  connectionStatus: 'disconnected',
  connectToPeer: (_peerId: string) => {},
  disconnect: () => {},
});

const useConnection = Platform.OS === 'web' ? useNearbyConnectionFallback : useNearbyConnection;

export default function AuthorizeDoctor() {
  const router = useRouter();
  const { nearbyPeers, connectedPeer, connectionStatus, connectToPeer, disconnect } = useConnection();

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton} accessibilityLabel="Back">
          <ActionIcon name="back" size={22} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>doctor/authorize-doctor</Text>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Title Section */}
        <View style={styles.titleSection}>
          <Text style={styles.title}>Authorize New Doctor</Text>
          <Text style={styles.subtitle}>
            Connect to a doctor&apos;s device that is discoverable on the local network
          </Text>
        </View>

        {/* Connection Status */}
        <View style={styles.statusBox}>
          <Text style={styles.statusLabel}>Connection status</Text>
          <Text style={styles.statusValue}>{connectionStatus}</Text>
        </View>

        {/* Connected peer */}
        {connectedPeer && (
          <View style={styles.connectedCard}>
            <View>
              <Text style={styles.deviceName}>{connectedPeer.name}</Text>
              <Text style={styles.deviceModel}>Connected</Text>
            </View>
            <TouchableOpacity style={styles.disconnectButton} onPress={disconnect}>
              <Text style={styles.disconnectButtonText}>Disconnect</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Devices Found Header */}
        <View style={styles.devicesHeader}>
          <Text style={styles.devicesCount}>Found {nearbyPeers.length} devices</Text>
        </View>

        {/* Device List */}
        {nearbyPeers.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyTitle}>No nearby devices found</Text>
            <Text style={styles.emptySubtitle}>
              Make sure the other device has MedMesh open, Bluetooth is enabled, and both
              devices are close together.
            </Text>
          </View>
        ) : (
          <View style={styles.deviceList}>
            {nearbyPeers.map((peer) => {
              const isConnected = connectedPeer?.peerId === peer.peerId;
              return (
                <View key={peer.peerId} style={styles.deviceCard}>
                  <View style={styles.deviceInfo}>
                    <Text style={styles.deviceName}>{peer.name}</Text>
                    <Text style={styles.deviceModel}>{peer.peerId}</Text>
                  </View>
                  <TouchableOpacity
                    style={[styles.connectButton, isConnected && styles.connectButtonDisabled]}
                    onPress={() => connectToPeer(peer.peerId)}
                    disabled={isConnected}
                  >
                    <Text style={styles.connectButtonText}>
                      {isConnected ? 'Connected' : 'Connect'}
                    </Text>
                  </TouchableOpacity>
                </View>
              );
            })}
          </View>
        )}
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
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#D6E6E8',
    gap: 12,
  },
  backButton: {
    width: 32,
    height: 32,
    justifyContent: 'center',
    alignItems: 'center',
  },
  backButtonText: {
    fontSize: 24,
    color: '#12343B',
  },
  headerTitle: {
    fontSize: 16,
    color: '#5A7378',
    fontFamily: Fonts.system,
  },
  content: {
    flex: 1,
  },
  titleSection: {
    padding: 20,
    paddingBottom: 16,
  },
  title: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#12343B',
    fontFamily: Fonts.system,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: '#5A7378',
    fontFamily: Fonts.system,
  },
  statusBox: {
    backgroundColor: '#E6F5F5',
    marginHorizontal: 20,
    marginBottom: 20,
    padding: 16,
    borderRadius: 12,
  },
  statusLabel: {
    fontSize: 12,
    color: '#5A7378',
    fontFamily: Fonts.system,
    marginBottom: 4,
  },
  statusValue: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#0F8B8D',
    fontFamily: Fonts.system,
  },
  connectedCard: {
    backgroundColor: '#ffffff',
    marginHorizontal: 20,
    marginBottom: 20,
    borderRadius: 16,
    padding: 16,
    borderLeftWidth: 4,
    borderLeftColor: '#16A085',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    shadowColor: '#12343B',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
  },
  devicesHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  devicesCount: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#12343B',
    fontFamily: Fonts.system,
  },
  deviceList: {
    paddingHorizontal: 20,
    gap: 16,
    paddingBottom: 40,
  },
  deviceCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    shadowColor: '#12343B',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
  },
  deviceInfo: {
    flex: 1,
    marginRight: 12,
  },
  deviceName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#12343B',
    fontFamily: Fonts.system,
    marginBottom: 4,
  },
  deviceModel: {
    fontSize: 14,
    color: '#5A7378',
    fontFamily: Fonts.system,
  },
  connectButton: {
    backgroundColor: '#0F8B8D',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
  },
  connectButtonDisabled: {
    backgroundColor: '#16A085',
  },
  connectButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#ffffff',
    fontFamily: Fonts.system,
  },
  disconnectButton: {
    backgroundColor: '#D64545',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
  },
  disconnectButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#ffffff',
    fontFamily: Fonts.system,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 40,
    paddingHorizontal: 32,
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
});
