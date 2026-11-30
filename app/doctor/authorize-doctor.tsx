import { Fonts } from '../../constants/Fonts';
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
            <ActivityIndicator size="small" color="#0F8B8D" />
            <Text style={styles.scanningText}>Searching local devices...</Text>
          </View>
        )}

        {/* Devices Found Header */}
        {!isScanning && (
          <View style={styles.devicesHeader}>
            <Text style={styles.devicesCount}>Found {devices.length} devices</Text>
            <TouchableOpacity onPress={handleRefresh} style={styles.refreshButton}>
              {isRefreshing ? (
                <ActivityIndicator size="small" color="#0F8B8D" />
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
  scanningBox: {
    backgroundColor: '#E6F5F5',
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
    color: '#0F8B8D',
    fontFamily: Fonts.system,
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
  refreshButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  refreshIcon: {
    fontSize: 18,
    color: '#0F8B8D',
  },
  refreshText: {
    fontSize: 14,
    color: '#0F8B8D',
    fontFamily: Fonts.system,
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
    shadowColor: '#12343B',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
  },
  deviceCardAuthorized: {
    borderLeftColor: '#16A085',
  },
  deviceCardOnboarding: {
    borderLeftColor: '#D64545',
  },
  deviceCardSelected: {
    borderWidth: 2,
    borderColor: '#0F8B8D',
    backgroundColor: '#E6F5F5',
  },
  selectionCheckbox: {
    position: 'absolute',
    top: 16,
    left: 16,
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#D6E6E8',
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  selectionCheckboxSelected: {
    backgroundColor: '#0F8B8D',
    borderColor: '#0F8B8D',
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
    backgroundColor: '#16A085',
  },
  statusIconOnboarding: {
    backgroundColor: '#D64545',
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
    color: '#12343B',
    fontFamily: Fonts.system,
    marginBottom: 4,
  },
  deviceModel: {
    fontSize: 14,
    color: '#5A7378',
    fontFamily: Fonts.system,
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
    color: '#5A7378',
    fontFamily: Fonts.system,
  },
  lastSeenText: {
    fontSize: 12,
    color: '#5A7378',
    fontFamily: Fonts.system,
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
    backgroundColor: '#D6E6E8',
    borderRadius: 4,
    overflow: 'hidden',
  },
  batteryFill: {
    height: '100%',
    borderRadius: 4,
  },
  batteryFillAuthorized: {
    backgroundColor: '#16A085',
  },
  batteryFillOnboarding: {
    backgroundColor: '#D64545',
  },
  batteryText: {
    fontSize: 12,
    color: '#5A7378',
    fontFamily: Fonts.system,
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
    backgroundColor: '#16A085',
  },
  statusBadgeOnboarding: {
    backgroundColor: '#D64545',
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    fontFamily: Fonts.system,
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
    borderTopColor: '#D6E6E8',
  },
  onboardButton: {
    backgroundColor: '#D6E6E8',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  onboardButtonEnabled: {
    backgroundColor: '#0F8B8D',
    shadowColor: '#0F8B8D',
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
    color: '#5A7378',
    fontFamily: Fonts.system,
  },
  onboardButtonTextEnabled: {
    color: '#ffffff',
  },
});