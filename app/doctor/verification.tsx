import { Fonts } from '../../constants/Fonts';
import { useRouter } from 'expo-router';
import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, ScrollView, ActivityIndicator, RefreshControl } from 'react-native';
import { useNearbyConnection } from '../../context/NearbyConnectionContext';
import { Platform } from 'react-native';

// Fallback hook for web platforms
const useNearbyConnectionFallback = () => {
  return {
    hasSynced: false,
    isSyncing: false,
    nearbyPeers: [],
    startSyncing: () => {},
    stopSyncing: () => {},
    connectionStatus: 'disconnected',
    setConnectionStatus: () => {},
    setNearbyPeers: () => {},
    setHasSynced: () => {},
    setConnectedPeer: () => {},
    connectToPeer: () => {},
    disconnect: () => {},
    sendTestMessage: () => {},
  };
};

// Resolved once per platform, so hook order never changes between renders
const useConnection = Platform.OS === 'web' ? useNearbyConnectionFallback : useNearbyConnection;

export default function DoctorVerification(): React.JSX.Element {
  const router = useRouter();

  // Use fallback hook on web platforms to avoid provider errors
  const {
    hasSynced,
    isSyncing,
    nearbyPeers,
    startSyncing,
    stopSyncing,
  } = useConnection();

  const [refreshing, setRefreshing] = useState(false);
  const [syncCompleted, setSyncCompleted] = useState(false);

  useEffect(() => {
    // Start searching for nearby doctors when component mounts
    startSyncing();

    return () => {
      // Clean up when component unmounts
      stopSyncing();
    };
  }, []);

  const handleRefresh = async () => {
    setRefreshing(true);
    // Trigger sync - the actual sync is handled by NearbyConnectionManager
    await new Promise(resolve => setTimeout(resolve, 1000));
    setRefreshing(false);
  };

  const handleContinue = () => {
    setSyncCompleted(true);
    router.push('/doctor/success');
  };

  const handleManualSync = () => {
    // Restart syncing
    stopSyncing();
    setTimeout(() => startSyncing(), 100);
  };

  const nearbyConnectionDoctor: { peerId: string; name: string; specialty?: string; distance?: string } | null =
    nearbyPeers?.length > 0 ? nearbyPeers[0] : null;

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={['#0F8B8D']}
          />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>Doctor Verification</Text>
          <Text style={styles.subtitle}>
            Syncing with local devices to verify your credentials
          </Text>
        </View>

        {/* Sync Status */}
        <View style={styles.statusCard}>
          <View style={styles.statusHeader}>
            <Text style={styles.statusTitle}>Device Sync</Text>
            {isSyncing && (
              <ActivityIndicator size="small" color="#0F8B8D" />
            )}
          </View>

          <View style={styles.statusContent}>
            {isSyncing ? (
              <View style={styles.searchingContainer}>
                <ActivityIndicator size="large" color="#0F8B8D" />
                <Text style={styles.searchingText}>Searching for nearby doctors...</Text>
              </View>
            ) : hasSynced ? (
              <View style={styles.successContainer}>
                <Text style={styles.successIcon}>✓</Text>
                <Text style={styles.successText}>Sync completed successfully</Text>
              </View>
            ) : (
              <View style={styles.pendingContainer}>
                <Text style={styles.pendingIcon}>⏳</Text>
                <Text style={styles.pendingText}>Waiting for sync...</Text>
              </View>
            )}
          </View>
        </View>

        {/* Nearby Doctor Found */}
        {nearbyConnectionDoctor && (
          <View style={styles.doctorCard}>
            <Text style={styles.doctorCardTitle}>Local Doctor Found</Text>
            <View style={styles.doctorInfo}>
              <Text style={styles.doctorName}>{nearbyConnectionDoctor.name}</Text>
              <Text style={styles.doctorSpecialty}>{nearbyConnectionDoctor.specialty || 'Specialty unknown'}</Text>
              <Text style={styles.doctorDistance}>
                Distance: {nearbyConnectionDoctor.distance || 'Unknown'}
              </Text>
            </View>
          </View>
        )}

        {/* Sync Actions */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Sync Actions</Text>

          <TouchableOpacity
            style={styles.actionButton}
            onPress={handleManualSync}
            disabled={isSyncing}
          >
            <Text style={styles.actionButtonText}>
              {isSyncing ? 'Searching...' : 'Manual Sync'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionButton, styles.secondaryButton]}
            onPress={() => {
              stopSyncing();
              setTimeout(() => startSyncing(), 100);
            }}
          >
            <Text style={styles.actionButtonText}>Restart Search</Text>
          </TouchableOpacity>
        </View>

        {/* Instructions */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Instructions</Text>
          <Text style={styles.instructionText}>
            1. Ensure Bluetooth is enabled on your device
          </Text>
          <Text style={styles.instructionText}>
            2. Make sure other doctors are nearby with the app open
          </Text>
          <Text style={styles.instructionText}>
            3. The app will automatically search and device sync with local doctors
          </Text>
          <Text style={styles.instructionText}>
            4. Once verification is complete, you can continue to your dashboard
          </Text>
        </View>

        {/* Continue Button */}
        <View style={styles.buttonContainer}>
          <TouchableOpacity
            style={[styles.continueButton, !(Platform.OS === 'web' || hasSynced) && styles.disabledButton]}
            onPress={handleContinue}
            disabled={Platform.OS !== 'web' && !hasSynced}
          >
            <Text style={styles.continueButtonText}>
              Continue to Dashboard
            </Text>
          </TouchableOpacity>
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
  scrollView: {
    flex: 1,
  },
  header: {
    alignItems: 'center',
    padding: 24,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#D6E6E8',
    shadowColor: '#12343B',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#12343B',
    fontFamily: Fonts.system,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    textAlign: 'center',
    color: '#5A7378',
    lineHeight: 22,
  },
  statusCard: {
    backgroundColor: '#ffffff',
    margin: 16,
    padding: 24,
    borderRadius: 16,
    shadowColor: '#12343B',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 5,
    borderWidth: 1,
    borderColor: '#D6E6E8',
  },
  statusHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  statusTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#12343B',
  },
  statusContent: {
    alignItems: 'center',
  },
  searchingContainer: {
    alignItems: 'center',
  },
  searchingText: {
    fontSize: 16,
    color: '#5A7378',
    marginTop: 12,
    textAlign: 'center',
  },
  successContainer: {
    alignItems: 'center',
  },
  successIcon: {
    fontSize: 48,
    color: '#16A085',
    marginBottom: 8,
  },
  successText: {
    fontSize: 18,
    color: '#16A085',
    fontWeight: '600',
  },
  pendingContainer: {
    alignItems: 'center',
  },
  pendingIcon: {
    fontSize: 48,
    color: '#f59e0b',
    marginBottom: 8,
  },
  pendingText: {
    fontSize: 18,
    color: '#f59e0b',
    fontWeight: '600',
  },
  errorContainer: {
    marginTop: 16,
    alignItems: 'center',
  },
  errorIcon: {
    fontSize: 24,
    marginBottom: 4,
  },
  errorText: {
    fontSize: 14,
    color: '#D64545',
    textAlign: 'center',
  },
  doctorCard: {
    backgroundColor: '#ffffff',
    margin: 16,
    padding: 24,
    borderRadius: 16,
    shadowColor: '#12343B',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 5,
    borderWidth: 1,
    borderColor: '#D6E6E8',
  },
  doctorCardTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#12343B',
    marginBottom: 12,
  },
  doctorInfo: {
    alignItems: 'flex-start',
  },
  doctorName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#12343B',
    marginBottom: 4,
  },
  doctorSpecialty: {
    fontSize: 14,
    color: '#5A7378',
    marginBottom: 2,
  },
  doctorDistance: {
    fontSize: 14,
    color: '#5A7378',
  },
  section: {
    backgroundColor: '#ffffff',
    margin: 16,
    padding: 24,
    borderRadius: 16,
    shadowColor: '#12343B',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 5,
    borderWidth: 1,
    borderColor: '#D6E6E8',
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 16,
    color: '#12343B',
    fontFamily: Fonts.system,
    paddingBottom: 12,
    borderBottomWidth: 2,
    borderBottomColor: '#D6E6E8',
  },
  actionButton: {
    backgroundColor: '#0F8B8D',
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 12,
    shadowColor: '#0F8B8D',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  secondaryButton: {
    backgroundColor: '#5A7378',
    shadowColor: '#5A7378',
  },
  actionButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  instructionText: {
    fontSize: 16,
    color: '#5A7378',
    marginBottom: 8,
    lineHeight: 24,
  },
  buttonContainer: {
    margin: 16,
    marginBottom: 32,
  },
  continueButton: {
    backgroundColor: '#16A085',
    paddingVertical: 18,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: '#16A085',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  disabledButton: {
    backgroundColor: '#D6E6E8',
    shadowColor: 'transparent',
  },
  continueButtonText: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '700',
    fontFamily: Fonts.system,
    letterSpacing: 0.5,
  },
});