import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

interface Device {
  id: string;
  name: string;
  deviceName: string;
  distance: string;
  lastSeen: string;
  battery: number;
  status: 'authorized' | 'onboarding' | 'pending';
}

export default function AuthorizeDoctor() {
  const router = useRouter();
  const [isScanning, setIsScanning] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [devices, setDevices] = useState<Device[]>([]);
  const [selectedDevices, setSelectedDevices] = useState<string[]>([]);

  // Mock devices data
  const mockDevices: Device[] = [
    {
      id: '1',
      name: 'Doctor Ahmed',
      deviceName: "Ahmed's iPhone",
      distance: '2.4m',
      lastSeen: '11:49:05',
      battery: 81,
      status: 'authorized',
    },
    {
      id: '2',
      name: 'Doctor Sarah',
      deviceName: "Sara's iPhone",
      distance: '5.4m',
      lastSeen: '11:48:18',
      battery: 81,
      status: 'onboarding',
    },
  ];

  useEffect(() => {
    // Simulate initial scanning
    const timer = setTimeout(() => {
      setIsScanning(false);
      setDevices(mockDevices);
    }, 2000);

    return () => clearTimeout(timer);
  }, []);

  const handleRefresh = () => {
    setIsRefreshing(true);
    setTimeout(() => {
      setIsRefreshing(false);
      setDevices(mockDevices);
    }, 1500);
  };

  const handleDeviceSelect = (deviceId: string) => {
    setSelectedDevices((prev) => {
      if (prev.includes(deviceId)) {
        return prev.filter((id) => id !== deviceId);
      } else {
        return [...prev, deviceId];
      }
    });
  };

  const handleOnboardNewDoctor = () => {
    if (selectedDevices.length === 2) {
      router.push('/doctor/onboard-review');
    }
  };

  const canOnboard = selectedDevices.length === 2;

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Text style={styles.backButtonText}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>doctor/authorize-doctor</Text>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Title Section */}
        <View style={styles.titleSection}>
          <Text style={styles.title}>Authorize New Doctor</Text>
          <Text style={styles.subtitle}>Select devices to onboard new doctors</Text>
        </View>

        {/* Scanning Status */}
        {isScanning && (
          <View style={styles.scanningBox}>
            <ActivityIndicator size="small" color="#3b82f6" />
            <Text style={styles.scanningText}>Searching local devices...</Text>
          </View>
        )}

        {/* Devices Found Header */}
        {!isScanning && (
          <View style={styles.devicesHeader}>
            <Text style={styles.devicesCount}>Found {devices.length} devices</Text>
            <TouchableOpacity onPress={handleRefresh} style={styles.refreshButton}>
              {isRefreshing ? (
                <ActivityIndicator size="small" color="#3b82f6" />
              ) : (
                <Text style={styles.refreshIcon}>↻</Text>
              )}
              <Text style={styles.refreshText}>Refreshing...</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Device List */}
        {!isScanning && (
          <View style={styles.deviceList}>
            {devices.map((device) => {
              const isSelected = selectedDevices.includes(device.id);
              return (
                <TouchableOpacity
                  key={device.id}
                  style={[
                    styles.deviceCard,
                    device.status === 'authorized' && styles.deviceCardAuthorized,
                    device.status === 'onboarding' && styles.deviceCardOnboarding,
                    isSelected && styles.deviceCardSelected,
                  ]}
                  onPress={() => handleDeviceSelect(device.id)}
                  activeOpacity={0.7}
                >
                {/* Selection Checkbox */}
                <View
                  style={[
                    styles.selectionCheckbox,
                    isSelected && styles.selectionCheckboxSelected,
                  ]}
                >
                  {isSelected && <Text style={styles.checkboxText}>✓</Text>}
                </View>

                {/* Status Icon */}
                <View
                  style={[
                    styles.statusIcon,
                    device.status === 'authorized' && styles.statusIconAuthorized,
                    device.status === 'onboarding' && styles.statusIconOnboarding,
                  ]}
                >
                  <Text style={styles.statusIconText}>
                    {device.status === 'authorized' ? '✓' : '⚠'}
                  </Text>
                </View>

                {/* Device Info */}
                <View style={styles.deviceInfo}>
                  <Text style={styles.deviceName}>{device.name}</Text>
                  <Text style={styles.deviceModel}>{device.deviceName}</Text>
                  <View style={styles.deviceMeta}>
                    <View style={styles.distanceBadge}>
                      <Text style={styles.distanceIcon}>📱</Text>
                      <Text style={styles.distanceText}>{device.distance}</Text>
                    </View>
                    <Text style={styles.lastSeenText}>Last seen: {device.lastSeen}</Text>
                  </View>
                </View>

                {/* Battery Indicator */}
                <View style={styles.batteryContainer}>
                  <View style={styles.batteryBar}>
                    <View
                      style={[
                        styles.batteryFill,
                        device.status === 'authorized' && styles.batteryFillAuthorized,
                        device.status === 'onboarding' && styles.batteryFillOnboarding,
                        { width: `${device.battery}%` },
                      ]}
                    />
                  </View>
                  <Text style={styles.batteryText}>{device.battery}%</Text>
                </View>

                {/* Status Badge */}
                <View style={styles.statusBadgeContainer}>
                  <View
                    style={[
                      styles.statusBadge,
                      device.status === 'authorized' && styles.statusBadgeAuthorized,
                      device.status === 'onboarding' && styles.statusBadgeOnboarding,
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusBadgeText,
                        device.status === 'authorized' && styles.statusBadgeTextAuthorized,
                        device.status === 'onboarding' && styles.statusBadgeTextOnboarding,
                      ]}
                    >
                      {device.status === 'authorized' ? 'Authorized Doctor' : 'Onboarding Doctor'}
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>
            );
            })}
          </View>
        )}
      </ScrollView>

      {/* Bottom Button */}
      <View style={styles.bottomContainer}>
        <TouchableOpacity
          style={[styles.onboardButton, canOnboard && styles.onboardButtonEnabled]}
          onPress={handleOnboardNewDoctor}
          disabled={!canOnboard}
        >
          <Text style={[styles.onboardButtonText, canOnboard && styles.onboardButtonTextEnabled]}>
            Onboard New Doctor {selectedDevices.length > 0 && `(${selectedDevices.length}/2)`}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  header: {
    backgroundColor: '#ffffff',
    paddingTop: 60,
    paddingBottom: 16,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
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
    color: '#1e293b',
  },
  headerTitle: {
    fontSize: 16,
    color: '#64748b',
    fontFamily: 'Arial, sans-serif',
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
    color: '#1e293b',
    fontFamily: 'Arial, sans-serif',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: '#64748b',
    fontFamily: 'Arial, sans-serif',
  },
  scanningBox: {
    backgroundColor: '#dbeafe',
    marginHorizontal: 20,
    marginBottom: 20,
    padding: 16,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  scanningText: {
    fontSize: 14,
    color: '#3b82f6',
    fontFamily: 'Arial, sans-serif',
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
    color: '#1e293b',
    fontFamily: 'Arial, sans-serif',
  },
  refreshButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  refreshIcon: {
    fontSize: 18,
    color: '#3b82f6',
  },
  refreshText: {
    fontSize: 14,
    color: '#3b82f6',
    fontFamily: 'Arial, sans-serif',
  },
  deviceList: {
    paddingHorizontal: 20,
    gap: 16,
    paddingBottom: 100,
  },
  deviceCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    borderLeftWidth: 4,
    shadowColor: '#000000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
  },
  deviceCardAuthorized: {
    borderLeftColor: '#22c55e',
  },
  deviceCardOnboarding: {
    borderLeftColor: '#ef4444',
  },
  deviceCardSelected: {
    borderWidth: 2,
    borderColor: '#3b82f6',
    backgroundColor: '#f0f9ff',
  },
  selectionCheckbox: {
    position: 'absolute',
    top: 16,
    left: 16,
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#cbd5e1',
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  selectionCheckboxSelected: {
    backgroundColor: '#3b82f6',
    borderColor: '#3b82f6',
  },
  checkboxText: {
    fontSize: 14,
    color: '#ffffff',
    fontWeight: 'bold',
  },
  statusIcon: {
    position: 'absolute',
    top: 16,
    right: 16,
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  statusIconAuthorized: {
    backgroundColor: '#22c55e',
  },
  statusIconOnboarding: {
    backgroundColor: '#ef4444',
  },
  statusIconText: {
    fontSize: 16,
    color: '#ffffff',
  },
  deviceInfo: {
    marginBottom: 12,
    paddingRight: 40,
    paddingLeft: 36,
  },
  deviceName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1e293b',
    fontFamily: 'Arial, sans-serif',
    marginBottom: 4,
  },
  deviceModel: {
    fontSize: 14,
    color: '#64748b',
    fontFamily: 'Arial, sans-serif',
    marginBottom: 8,
  },
  deviceMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  distanceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  distanceIcon: {
    fontSize: 12,
  },
  distanceText: {
    fontSize: 12,
    color: '#64748b',
    fontFamily: 'Arial, sans-serif',
  },
  lastSeenText: {
    fontSize: 12,
    color: '#94a3b8',
    fontFamily: 'Arial, sans-serif',
  },
  batteryContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
    paddingLeft: 36,
  },
  batteryBar: {
    flex: 1,
    height: 8,
    backgroundColor: '#e2e8f0',
    borderRadius: 4,
    overflow: 'hidden',
  },
  batteryFill: {
    height: '100%',
    borderRadius: 4,
  },
  batteryFillAuthorized: {
    backgroundColor: '#22c55e',
  },
  batteryFillOnboarding: {
    backgroundColor: '#ef4444',
  },
  batteryText: {
    fontSize: 12,
    color: '#64748b',
    fontFamily: 'Arial, sans-serif',
    minWidth: 35,
  },
  statusBadgeContainer: {
    alignItems: 'flex-start',
    paddingLeft: 36,
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  statusBadgeAuthorized: {
    backgroundColor: '#22c55e',
  },
  statusBadgeOnboarding: {
    backgroundColor: '#ef4444',
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    fontFamily: 'Arial, sans-serif',
  },
  statusBadgeTextAuthorized: {
    color: '#ffffff',
  },
  statusBadgeTextOnboarding: {
    color: '#ffffff',
  },
  bottomContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#ffffff',
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
  },
  onboardButton: {
    backgroundColor: '#e2e8f0',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  onboardButtonEnabled: {
    backgroundColor: '#3b82f6',
    shadowColor: '#3b82f6',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  onboardButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#94a3b8',
    fontFamily: 'Arial, sans-serif',
  },
  onboardButtonTextEnabled: {
    color: '#ffffff',
  },
});