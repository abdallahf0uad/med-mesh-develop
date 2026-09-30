import React from 'react';
import { StyleSheet, Text, View, TouchableOpacity, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { useDatabase } from '../../src/hooks/useDatabase';

export default function DoctorDashboard() {
  const router = useRouter();
  const { currentUser } = useDatabase();

  const handleBack = () => {
    router.push('/main-access');
  };

  const dashboardItems = [
    {
      title: 'Add Patient',
      subtitle: 'Register a new patient',
      action: () => router.push('/doctor/add-patient'),
      color: '#10b981'
    },
    {
      title: 'Search Patients',
      subtitle: 'Find and view patient records',
      action: () => router.push('/doctor/search-patient'),
      color: '#3b82f6'
    },
    {
      title: 'View Profile',
      subtitle: 'Manage your professional profile',
      action: () => router.push('/doctor/view-profile'),
      color: '#3b82f6'
    },
    {
      title: 'Authorise New Doctor',
      subtitle: 'Grant access to a new healthcare provider',
      action: () => router.push('/doctor/authorize-doctor'),
      color: '#3b82f6'
    },
    {
      title: 'Sync Devices',
      subtitle: 'Connect and synchronize with other devices',
      action: () => router.push('/sync'),
      color: '#3b82f6'
    }
  ];

  return (
    <View style={styles.container}>
      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerContent}>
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
              {currentUser ? currentUser.deviceId : 'Loading...'}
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
                <Text style={styles.arrowText}>→</Text>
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
    backgroundColor: '#f8fafc',
  },
  scrollView: {
    flex: 1,
  },
  header: {
    backgroundColor: '#ffffff',
    paddingVertical: 32,
    paddingHorizontal: 24,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    shadowColor: '#000000',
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
    color: '#1e293b',
    fontFamily: 'Arial, sans-serif',
    marginBottom: 8,
  },
  headerSubtitle: {
    fontSize: 16,
    color: '#64748b',
    fontFamily: 'Arial, sans-serif',
    textAlign: 'center',
  },
  doctorInfoSection: {
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 10,
  },
  doctorInfoCard: {
    backgroundColor: '#3b82f6',
    borderRadius: 16,
    padding: 20,
    shadowColor: '#3b82f6',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#3b82f6',
    alignItems: 'center',
  },
  doctorNameLabel: {
    fontSize: 14,
    color: '#ffffff',
    fontFamily: 'Arial, sans-serif',
    marginBottom: 4,
    textAlign: 'center',
    opacity: 0.9,
  },
  doctorName: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#ffffff',
    fontFamily: 'Arial, sans-serif',
    textAlign: 'center',
  },
  doctorIdLabel: {
    fontSize: 14,
    color: '#ffffff',
    fontFamily: 'Arial, sans-serif',
    marginBottom: 4,
    marginTop: 12,
    textAlign: 'center',
    opacity: 0.9,
  },
  doctorId: {
    fontSize: 16,
    color: '#ffffff',
    fontFamily: 'Arial, sans-serif',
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
    shadowColor: '#000000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#e2e8f0',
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
    color: '#1e293b',
    fontFamily: 'Arial, sans-serif',
    marginBottom: 4,
  },
  cardSubtitle: {
    fontSize: 14,
    color: '#64748b',
    fontFamily: 'Arial, sans-serif',
  },
  cardArrow: {
    width: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  arrowText: {
    fontSize: 16,
    color: '#64748b',
    fontWeight: 'bold',
  },
});