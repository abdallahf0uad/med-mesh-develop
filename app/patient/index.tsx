import { Fonts } from '../../constants/Fonts';
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, TouchableOpacity, View, ScrollView, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { useDatabase } from '../../src/hooks/useDatabase';
import { useAuth } from '../../src/context/AuthContext';
import { PatientDocument, UserDocument } from '../../src/database/types/pouchdb';
import { scaleSize, useResponsive } from '../../src/utils/responsive';
import { formatDate } from '../../src/utils/dates';
import { formatPatientId } from '../../src/utils/patientNumber';
import { ActionIcon, ActionIconName } from '../../components/ActionIcon';
import { BackButton } from '../../components/BackButton';

export default function PatientDashboard() {
  const router = useRouter();
  const { signOut } = useAuth();
  const { repositories, deviceOwner } = useDatabase();
  const { scale } = useResponsive();
  const [patientData, setPatientData] = useState<PatientDocument | null>(null);
  const [userData, setUserData] = useState<UserDocument | null>(null);
  const [loading, setLoading] = useState(true);

  // Load the patient profile owned by this device's user. Synced patients
  // from other devices are stored locally too, so taking the first patient
  // would show a doctor's patient instead of the signed-in patient.
  const loadPatientData = useCallback(async () => {
    if (!repositories) return;
    try {
      const localPatient = deviceOwner
        ? await repositories.patient.getPatientByCreatedBy(deviceOwner.deviceId)
        : null;

      if (!localPatient) {
        setPatientData(null);
        setUserData(null);
        return;
      }

      setPatientData(localPatient);

      // Find corresponding user record
      const users = await repositories.user.getAllUsers();
      const correspondingUser = users.find(user =>
        user.role === 'patient' &&
        user.deviceId === localPatient.createdBy
      );
      setUserData(correspondingUser ?? null);
    } catch (error) {
      console.error('Error loading patient data:', error);
    } finally {
      setLoading(false);
    }
  }, [repositories, deviceOwner]);

  useEffect(() => {
    loadPatientData();
  }, [loadPatientData]);

  const getFullName = (user: UserDocument | null) => {
    if (!user) return 'Unknown Patient';

    const parts = [user.firstName, user.middleName, user.lastName].filter(Boolean);
    return parts.join(' ');
  };

  const handleLogout = () => {
    Alert.alert(
      'Log Out',
      'You will need your password to sign in again.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Log Out',
          style: 'destructive',
          onPress: () => {
            signOut();
            router.replace('/onboarding');
          },
        },
      ]
    );
  };

  const dashboardItems = [
    {
      title: 'View Medical Records',
      subtitle: 'Access your complete medical history',
      action: () => router.push('/patient/medical-records'),
      color: '#0F8B8D'
    },
    {
      title: 'Sync with Doctor',
      subtitle: 'Connect and share data with healthcare provider',
      action: () => router.push('/sync'),
      color: '#0F8B8D'
    },
    {
      title: 'Profile Settings',
      subtitle: 'Manage your personal information',
      action: () => router.push('/patient/profile-settings'),
      color: '#0F8B8D'
    },
    {
      title: 'Backup & Restore',
      subtitle: 'Create or restore an encrypted backup',
      action: () => router.push('/backup'),
      color: '#0F8B8D'
    },
    {
      title: 'Log Out',
      subtitle: 'Sign out of this device',
      action: handleLogout,
      icon: 'logout' as ActionIconName,
      color: '#D64545'
    }
  ];

  return (
    <View style={styles.container}>
      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={[styles.header, { padding: scaleSize(16, scale) }]}>
          <View style={styles.headerContent}>
            <BackButton fallback="/main-access" floating />
          </View>
        </View>

        {/* Patient Info Section */}
        <View style={styles.patientInfoSection}>
          {loading ? (
            <View style={styles.patientInfoCard}>
              <ActivityIndicator size="large" color="#ffffff" />
              <Text style={styles.loadingText}>Loading patient data...</Text>
            </View>
          ) : patientData ? (
            <View style={styles.patientInfoCard}>
              <Text style={styles.patientName}>
                {userData ? getFullName(userData) : 'Unknown Patient'}
              </Text>
              <Text style={styles.patientIdLabel}>Patient ID</Text>
              <Text style={styles.patientId}>{formatPatientId(patientData)}</Text>
              {patientData.dateOfBirth && (
                <Text style={styles.patientDob}>
                  DOB: {formatDate(patientData.dateOfBirth)}
                </Text>
              )}
            </View>
          ) : (
            <View style={styles.patientInfoCard}>
              <Text style={styles.patientName}>No Patient Data</Text>
              <Text style={styles.patientIdLabel}>Please register first</Text>
            </View>
          )}
        </View>

        {/* Dashboard Cards */}
        <View style={styles.cardsContainer}>
          {dashboardItems.map((item, index) => (
            <TouchableOpacity
              key={index}
              style={styles.dashboardCard}
              onPress={item.action}
              activeOpacity={0.7}
            >
              <View style={[styles.cardIndicator, { backgroundColor: item.color }]} />
              <View style={styles.cardContent}>
                <Text style={styles.cardTitle}>{item.title}</Text>
                <Text style={styles.cardSubtitle}>{item.subtitle}</Text>
              </View>
              <View style={styles.cardArrow}>
                <ActionIcon
                  name={item.icon ?? 'enter'}
                  size={20}
                  color={item.title === 'Log Out' ? '#D64545' : '#5A7378'}
                />
              </View>
            </TouchableOpacity>
          ))}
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
    backgroundColor: '#ffffff',
    paddingVertical: 32,
    paddingHorizontal: 24,
    borderBottomWidth: 1,
    borderBottomColor: '#D6E6E8',
    shadowColor: '#12343B',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 3,
  },
  headerContent: {
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#12343B',
    fontFamily: Fonts.system,
    marginBottom: 8,
  },
  headerSubtitle: {
    fontSize: 16,
    color: '#5A7378',
    fontFamily: Fonts.system,
    textAlign: 'center',
  },
  patientInfoSection: {
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 10,
  },
  patientInfoCard: {
    backgroundColor: '#0F8B8D',
    borderRadius: 16,
    padding: 20,
    shadowColor: '#0F8B8D',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#0F8B8D',
    alignItems: 'center',
  },
  patientNameLabel: {
    fontSize: 14,
    color: '#ffffff',
    fontFamily: Fonts.system,
    marginBottom: 4,
    textAlign: 'center',
    opacity: 0.9,
  },
  patientName: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#ffffff',
    fontFamily: Fonts.system,
    textAlign: 'center',
  },
  patientIdLabel: {
    fontSize: 14,
    color: '#ffffff',
    fontFamily: Fonts.system,
    marginBottom: 4,
    marginTop: 12,
    textAlign: 'center',
    opacity: 0.9,
  },
  patientId: {
    fontSize: 16,
    color: '#ffffff',
    fontFamily: Fonts.system,
    textAlign: 'center',
    fontWeight: 'bold',
  },
  patientDob: {
    fontSize: 14,
    color: '#ffffff',
    fontFamily: Fonts.system,
    textAlign: 'center',
    marginTop: 8,
    opacity: 0.9,
  },
  loadingText: {
    fontSize: 16,
    color: '#ffffff',
    fontFamily: Fonts.system,
    textAlign: 'center',
    marginTop: 12,
    opacity: 0.9,
  },
  cardsContainer: {
    padding: 24,
    gap: 16,
  },
  dashboardCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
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
  cardIndicator: {
    width: 4,
    height: 40,
    borderRadius: 2,
    marginRight: 16,
  },
  cardContent: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#12343B',
    fontFamily: Fonts.system,
    marginBottom: 4,
  },
  cardSubtitle: {
    fontSize: 14,
    color: '#5A7378',
    fontFamily: Fonts.system,
  },
  cardArrow: {
    width: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  arrowText: {
    fontSize: 16,
    color: '#5A7378',
    fontWeight: 'bold',
  },
  statsSection: {
    paddingHorizontal: 24,
    paddingBottom: 24,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#12343B',
    fontFamily: Fonts.system,
    marginBottom: 16,
  },
  statsContainer: {
    flexDirection: 'row',
    gap: 12,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#ffffff',
    padding: 20,
    borderRadius: 16,
    alignItems: 'center',
    shadowColor: '#12343B',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
    borderWidth: 1,
    borderColor: '#D6E6E8',
  },
  statNumber: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#12343B',
    fontFamily: Fonts.system,
  },
  statLabel: {
    fontSize: 14,
    color: '#5A7378',
    fontFamily: Fonts.system,
    marginTop: 4,
  },
});
