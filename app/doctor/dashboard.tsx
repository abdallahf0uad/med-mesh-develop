import { Fonts } from '../../constants/Fonts';
import React from 'react';
import { Alert, StyleSheet, Text, View, TouchableOpacity, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { useDatabase } from '../../src/hooks/useDatabase';
import { useAuth } from '../../src/context/AuthContext';
import { scaleSize, useResponsive } from '../../src/utils/responsive';
import { ActionIcon, ActionIconName } from '../../components/ActionIcon';
import { BackButton } from '../../components/BackButton';
import { formatDeviceId } from '../../src/utils/deviceNumber';

export default function DoctorDashboard() {
  const router = useRouter();
  const { signOut } = useAuth();
  const { currentUser } = useDatabase();
  const { scale } = useResponsive();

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
      title: 'Add Patient',
      subtitle: 'Register a new patient',
      action: () => router.push('/doctor/add-patient'),
      color: '#16A085'
    },
    {
      title: 'Search Patients',
      subtitle: 'Find and view patient records',
      action: () => router.push('/doctor/search-patient'),
      color: '#0F8B8D'
    },
    {
      title: 'View Profile',
      subtitle: 'Manage your professional profile',
      action: () => router.push('/doctor/view-profile'),
      color: '#0F8B8D'
    },
    {
      title: 'Authorise New Doctor',
      subtitle: 'Grant access to a new healthcare provider',
      action: () => router.push('/doctor/authorize-doctor'),
      color: '#0F8B8D'
    },
    {
      title: 'Sync Devices',
      subtitle: 'Connect and synchronize with other devices',
      action: () => router.push('/sync'),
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

        {/* Doctor Info Section */}
        <View style={styles.doctorInfoSection}>
          <View style={styles.doctorInfoCard}>
            <Text style={styles.doctorName}>
              {currentUser ? `Dr. ${currentUser.firstName} ${currentUser.lastName}` : 'Loading...'}
            </Text>
            <Text style={styles.doctorIdLabel}>Device ID</Text>
            <Text style={styles.doctorId}>
              {currentUser ? formatDeviceId(currentUser.deviceId) : 'Loading...'}
            </Text>
          </View>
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
  doctorInfoSection: {
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 10,
  },
  doctorInfoCard: {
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
  doctorNameLabel: {
    fontSize: 14,
    color: '#ffffff',
    fontFamily: Fonts.system,
    marginBottom: 4,
    textAlign: 'center',
    opacity: 0.9,
  },
  doctorName: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#ffffff',
    fontFamily: Fonts.system,
    textAlign: 'center',
  },
  doctorIdLabel: {
    fontSize: 14,
    color: '#ffffff',
    fontFamily: Fonts.system,
    marginBottom: 4,
    marginTop: 12,
    textAlign: 'center',
    opacity: 0.9,
  },
  doctorId: {
    fontSize: 16,
    color: '#ffffff',
    fontFamily: Fonts.system,
    textAlign: 'center',
    fontWeight: 'bold',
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
});