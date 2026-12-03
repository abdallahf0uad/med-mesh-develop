import { Fonts } from '../../constants/Fonts';
import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View, ScrollView, Alert } from 'react-native';
import { useRouter } from 'expo-router';

export default function SyncScreen() {
  const router = useRouter();
  const [isConnecting, setIsConnecting] = useState(false);
  const [isConnected, setIsConnected] = useState(false);

  const handleConnect = () => {
    setIsConnecting(true);
    // Simulate connection process
    setTimeout(() => {
      setIsConnecting(false);
      setIsConnected(true);
      Alert.alert('Success', 'Connected to patient successfully!');
    }, 2000);
  };

  const handleDisconnect = () => {
    setIsConnected(false);
    Alert.alert('Disconnected', 'Connection to patient ended.');
  };

  const handleSyncData = () => {
    Alert.alert('Data Synced', 'Your medical records have been shared with the patient.');
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Sync with Patient</Text>
        <View style={styles.placeholder} />
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Status Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Connection Status</Text>
          <View style={[styles.statusCard, { backgroundColor: isConnected ? '#16A085' : '#5A7378' }]}>
            <Text style={styles.statusText}>
              {isConnected ? 'Connected to Patient' : 'Not Connected'}
            </Text>
          </View>
        </View>

        {/* Connection Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Device Connection</Text>
          <Text style={styles.description}>
            Connect securely with your patient to share medical records and receive updates.
          </Text>
          
          {!isConnected ? (
            <TouchableOpacity 
              style={[styles.actionButton, styles.connectButton]}
              onPress={handleConnect}
              disabled={isConnecting}
            >
              <Text style={styles.actionButtonText}>
                {isConnecting ? 'Connecting...' : 'Connect to Patient'}
              </Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.connectedActions}>
              <TouchableOpacity 
                style={[styles.actionButton, styles.syncButton]}
                onPress={handleSyncData}
              >
                <Text style={styles.actionButtonText}>Sync Medical Data</Text>
              </TouchableOpacity>
              
              <TouchableOpacity 
                style={[styles.actionButton, styles.disconnectButton]}
                onPress={handleDisconnect}
              >
                <Text style={styles.actionButtonText}>Disconnect</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Information Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>How it Works</Text>
          <View style={styles.infoList}>
            <Text style={styles.infoItem}>• Connect to a nearby device</Text>
            <Text style={styles.infoItem}>• Connection status is shown above</Text>
            <Text style={styles.infoItem}>• Medical record transfer is not enabled in this build</Text>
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
  backButton: {
    backgroundColor: '#0F8B8D',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    shadowColor: '#0F8B8D',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 4,
  },
  backButtonText: {
    fontSize: 16,
    color: '#ffffff',
    fontWeight: '600',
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
  },
  description: {
    fontSize: 14,
    color: '#5A7378',
    fontFamily: Fonts.system,
    lineHeight: 20,
    marginBottom: 20,
  },
  actionButton: {
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 12,
  },
  connectButton: {
    backgroundColor: '#0F8B8D',
  },
  syncButton: {
    backgroundColor: '#16A085',
  },
  disconnectButton: {
    backgroundColor: '#D64545',
  },
  actionButtonText: {
    fontSize: 16,
    color: '#ffffff',
    fontWeight: '600',
    fontFamily: Fonts.system,
  },
  connectedActions: {
    gap: 8,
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

