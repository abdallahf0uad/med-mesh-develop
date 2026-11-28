import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, TouchableOpacity, View, ScrollView, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { PouchPatientRepository, PouchUserRepository } from '../../src/database/repositories';
import { PatientDocument, UserDocument } from '../../src/database/types/pouchdb';

export default function PatientDashboard() {
  const router = useRouter();
  const [patientData, setPatientData] = useState<PatientDocument | null>(null);
  const [userData, setUserData] = useState<UserDocument | null>(null);
  const [loading, setLoading] = useState(true);

  // Load patient data on component mount
  useEffect(() => {
    loadPatientData();
  }, []);

  const loadPatientData = async () => {
    try {
      const patientRepo = new PouchPatientRepository();
      const userRepo = new PouchUserRepository();

      // For now, we'll get the first patient (in a real app, this would be the logged-in user)
      const patients = await patientRepo.getAllPatients();
      const users = await userRepo.getAllUsers();

      if (patients.length > 0) {
        setPatientData(patients[0] as unknown as PatientDocument);

        // Find corresponding user record
        const correspondingUser = users.find(user =>
          user.role === 'patient' &&
          user.deviceId === patients[0].createdBy
        );
        if (correspondingUser) {
          setUserData(correspondingUser);
        }
      }
    } catch (error) {
      console.error('Error loading patient data:', error);
    } finally {
      setLoading(false);
    }
  };

  const getFullName = (user: UserDocument | null) => {
    if (!user) return 'Unknown Patient';

    const parts = [user.firstName, user.middleName, user.lastName].filter(Boolean);
    return parts.join(' ');
  };

  const handleBack = () => {
    router.push('/main-access');
  };

  const dashboardItems = [
    {
      title: 'View Medical Records',
      subtitle: 'Access your complete medical history',
      action: () => router.push('/patient/medical-records'),
      color: '#3b82f6'
    },
    {
      title: 'Sync with Doctor',
      subtitle: 'Connect and share data with healthcare provider',
      action: () => router.push('/sync'),
      color: '#3b82f6'
    },
    {
      title: 'Profile Settings',
      subtitle: 'Manage your personal information',
      action: () => router.push('/patient/profile-settings'),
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
              <Text style={styles.patientId}>{patientData._id}</Text>
              {patientData.dateOfBirth && (
                <Text style={styles.patientDob}>
                  DOB: {new Date(patientData.dateOfBirth).toLocaleDateString()}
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
  patientInfoSection: {
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 10,
  },
  patientInfoCard: {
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
  patientNameLabel: {
    fontSize: 14,
    color: '#ffffff',
    fontFamily: 'Arial, sans-serif',
    marginBottom: 4,
    textAlign: 'center',
    opacity: 0.9,
  },
  patientName: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#ffffff',
    fontFamily: 'Arial, sans-serif',
    textAlign: 'center',
  },
  patientIdLabel: {
    fontSize: 14,
    color: '#ffffff',
    fontFamily: 'Arial, sans-serif',
    marginBottom: 4,
    marginTop: 12,
    textAlign: 'center',
    opacity: 0.9,
  },
  patientId: {
    fontSize: 16,
    color: '#ffffff',
    fontFamily: 'Arial, sans-serif',
    textAlign: 'center',
    fontWeight: 'bold',
  },
  patientDob: {
    fontSize: 14,
    color: '#ffffff',
    fontFamily: 'Arial, sans-serif',
    textAlign: 'center',
    marginTop: 8,
    opacity: 0.9,
  },
  loadingText: {
    fontSize: 16,
    color: '#ffffff',
    fontFamily: 'Arial, sans-serif',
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
  statsSection: {
    paddingHorizontal: 24,
    paddingBottom: 24,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1e293b',
    fontFamily: 'Arial, sans-serif',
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
    shadowColor: '#000000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  statNumber: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#1e293b',
    fontFamily: 'Arial, sans-serif',
  },
  statLabel: {
    fontSize: 14,
    color: '#64748b',
    fontFamily: 'Arial, sans-serif',
    marginTop: 4,
  },
});
