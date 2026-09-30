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

export default function DoctorVerification(): JSX.Element {
  const router = useRouter();

  // Use fallback hook on web platforms to avoid provider errors
  const {
    hasSynced,
    isSyncing,
    nearbyPeers,
    startSyncing,
    stopSyncing,
  } = Platform.OS === 'web' ? useNearbyConnectionFallback() : useNearbyConnection();

  const [refreshing, setRefreshing] = useState(false);
  const [syncCompleted, setSyncCompleted] = useState(false);

  // Nearby-device sync is unavailable on web, so allow continuing there.
  // On native, require a completed sync before continuing.
  const canContinue = Platform.OS === 'web' || hasSynced;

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

  const nearbyConnectionDoctor = nearbyPeers?.length > 0 ? nearbyPeers[0] : null;

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={['#3b82f6']}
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
              <ActivityIndicator size="small" color="#3b82f6" />
            )}
          </View>

          <View style={styles.statusContent}>
            {isSyncing ? (
              <View style={styles.searchingContainer}>
                <ActivityIndicator size="large" color="#3b82f6" />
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
              <Text style={styles.doctorSpecialty}>{nearbyConnectionDoctor.specialty}</Text>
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
          {Platform.OS === 'web' && (
            <Text style={styles.webNote}>
              Nearby-device sync is not available on web — you can continue without it.
            </Text>
          )}
          <TouchableOpacity
            style={[styles.continueButton, !canContinue && styles.disabledButton]}
            onPress={handleContinue}
            disabled={!canContinue}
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
    backgroundColor: '#f8fafc',
  },
  scrollView: {
    flex: 1,
  },
  header: {
    alignItems: 'center',
    padding: 24,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    shadowColor: '#000000',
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
    color: '#1e293b',
    fontFamily: 'Arial, sans-serif',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    textAlign: 'center',
    color: '#666666',
    lineHeight: 22,
  },
  statusCard: {
    backgroundColor: '#ffffff',
    margin: 16,
    padding: 24,
    borderRadius: 16,
    shadowColor: '#000000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 5,
    borderWidth: 1,
    borderColor: '#e2e8f0',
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
    color: '#1e293b',
  },
  statusContent: {
    alignItems: 'center',
  },
  searchingContainer: {
    alignItems: 'center',
  },
  searchingText: {
    fontSize: 16,
    color: '#64748b',
    marginTop: 12,
    textAlign: 'center',
  },
  successContainer: {
    alignItems: 'center',
  },
  successIcon: {
    fontSize: 48,
    color: '#10b981',
    marginBottom: 8,
  },
  successText: {
    fontSize: 18,
    color: '#10b981',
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
    color: '#ef4444',
    textAlign: 'center',
  },
  doctorCard: {
    backgroundColor: '#ffffff',
    margin: 16,
    padding: 24,
    borderRadius: 16,
    shadowColor: '#000000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 5,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  doctorCardTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1e293b',
    marginBottom: 12,
  },
  doctorInfo: {
    alignItems: 'flex-start',
  },
  doctorName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1e293b',
    marginBottom: 4,
  },
  doctorSpecialty: {
    fontSize: 14,
    color: '#64748b',
    marginBottom: 2,
  },
  doctorDistance: {
    fontSize: 14,
    color: '#64748b',
  },
  section: {
    backgroundColor: '#ffffff',
    margin: 16,
    padding: 24,
    borderRadius: 16,
    shadowColor: '#000000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 5,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 16,
    color: '#1e293b',
    fontFamily: 'Arial, sans-serif',
    paddingBottom: 12,
    borderBottomWidth: 2,
    borderBottomColor: '#e2e8f0',
  },
  actionButton: {
    backgroundColor: '#3b82f6',
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 12,
    shadowColor: '#3b82f6',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  secondaryButton: {
    backgroundColor: '#6b7280',
    shadowColor: '#6b7280',
  },
  actionButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  instructionText: {
    fontSize: 16,
    color: '#64748b',
    marginBottom: 8,
    lineHeight: 24,
  },
  buttonContainer: {
    margin: 16,
    marginBottom: 32,
  },
  webNote: {
    fontSize: 14,
    color: '#64748b',
    textAlign: 'center',
    marginBottom: 12,
    lineHeight: 20,
  },
  continueButton: {
    backgroundColor: '#10b981',
    paddingVertical: 18,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: '#10b981',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  disabledButton: {
    backgroundColor: '#d1d5db',
    shadowColor: 'transparent',
  },
  continueButtonText: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '700',
    fontFamily: 'Arial, sans-serif',
    letterSpacing: 0.5,
  },
});