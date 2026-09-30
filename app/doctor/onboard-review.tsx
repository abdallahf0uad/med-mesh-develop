import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

type AuthStatus = 'review' | 'waiting' | 'success' | 'rejected';

export default function OnboardReview() {
  const router = useRouter();
  const [authStatus, setAuthStatus] = useState<AuthStatus>('review');

  const doctorData = {
    name: 'Doctor Sarah',
    deviceName: "Sara's iPhone",
    battery: 87,
    credentials: 'MD, Internal Medicine',
    specialization: 'Internal Medicine & Cardiology',
    licenseNumber: 'MD-2024-7891',
    hospital: 'City General Hospital',
    experience: '8 years',
  };

  const handleReject = () => {
    setAuthStatus('rejected');
  };

  const handleAuthorize = () => {
    setAuthStatus('waiting');
    // Simulate waiting for second doctor approval (3 seconds)
    setTimeout(() => {
      setAuthStatus('success');
    }, 3000);
  };

  const handleBackToAuthorization = () => {
    router.back();
  };

  const handleBackToDashboard = () => {
    router.push('/doctor/dashboard');
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Text style={styles.backButtonText}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>doctor/onboard-review</Text>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Title Section */}
        <View style={styles.titleSection}>
          <Text style={styles.title}>
            {authStatus === 'review' && 'Review Doctor Authorization'}
            {authStatus === 'waiting' && 'Waiting for Approval'}
            {authStatus === 'success' && 'Onboarding Successful'}
            {authStatus === 'rejected' && 'Authorization Rejected'}
          </Text>
          <Text style={styles.subtitle}>
            {authStatus === 'review' && 'Review the details below before authorizing this doctor'}
            {authStatus === 'waiting' && 'Waiting for the other authorized doctor to approve...'}
            {authStatus === 'success' && 'Doctor has been successfully onboarded to the system'}
            {authStatus === 'rejected' && 'The authorization request has been rejected'}
          </Text>
        </View>

        {/* Status Messages */}
        {authStatus === 'waiting' && (
          <View style={styles.statusCard}>
            <ActivityIndicator size="large" color="#3b82f6" />
            <Text style={styles.statusTitle}>Awaiting Second Approval</Text>
            <Text style={styles.statusMessage}>
              Waiting for Doctor Ahmed to approve this authorization request...
            </Text>
          </View>
        )}

        {authStatus === 'success' && (
          <View style={[styles.statusCard, styles.successCard]}>
            <View style={styles.successIcon}>
              <Text style={styles.successIconText}>✓</Text>
            </View>
            <Text style={styles.statusTitle}>Authorization Complete</Text>
            <Text style={styles.statusMessage}>
              {doctorData.name} has been successfully authorized and can now access patient records.
            </Text>
          </View>
        )}

        {authStatus === 'rejected' && (
          <View style={[styles.statusCard, styles.rejectedCard]}>
            <View style={styles.rejectedIcon}>
              <Text style={styles.rejectedIconText}>✕</Text>
            </View>
            <Text style={styles.statusTitle}>Authorization Denied</Text>
            <Text style={styles.statusMessage}>
              The authorization request for {doctorData.name} has been rejected.
            </Text>
          </View>
        )}

        {/* Doctor Card - Only show in review state */}
        {authStatus === 'review' && (
          <View style={styles.doctorCard}>
          {/* Doctor Header */}
          <View style={styles.doctorHeader}>
            <View>
              <Text style={styles.doctorName}>{doctorData.name}</Text>
              <Text style={styles.deviceName}>{doctorData.deviceName}</Text>
            </View>
            <View style={styles.batteryContainer}>
              <View style={styles.batteryBar}>
                <View style={[styles.batteryFill, { width: `${doctorData.battery}%` }]} />
              </View>
              <Text style={styles.batteryText}>{doctorData.battery}%</Text>
            </View>
          </View>

          {/* Professional Details Section */}
          <View style={styles.detailsSection}>
            <Text style={styles.sectionTitle}>Professional Details</Text>

            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Credentials:</Text>
              <Text style={styles.detailValue}>{doctorData.credentials}</Text>
            </View>

            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Specialization:</Text>
              <Text style={styles.detailValue}>{doctorData.specialization}</Text>
            </View>

            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>License Number:</Text>
              <Text style={styles.detailValue}>{doctorData.licenseNumber}</Text>
            </View>

            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Hospital:</Text>
              <Text style={styles.detailValue}>{doctorData.hospital}</Text>
            </View>

            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Experience:</Text>
              <Text style={styles.detailValue}>{doctorData.experience}</Text>
            </View>
          </View>
        </View>
        )}
      </ScrollView>

      {/* Bottom Action Buttons */}
      {authStatus === 'review' && (
        <View style={styles.bottomContainer}>
          <TouchableOpacity style={styles.rejectButton} onPress={handleReject}>
            <Text style={styles.rejectButtonText}>Reject</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.authorizeButton} onPress={handleAuthorize}>
            <Text style={styles.authorizeButtonText}>Authorize Doctor</Text>
          </TouchableOpacity>
        </View>
      )}

      {authStatus === 'rejected' && (
        <View style={styles.bottomContainer}>
          <TouchableOpacity style={styles.backButton2} onPress={handleBackToAuthorization}>
            <Text style={styles.backButtonText2}>Back to Doctor Authorization</Text>
          </TouchableOpacity>
        </View>
      )}

      {authStatus === 'success' && (
        <View style={styles.bottomContainer}>
          <TouchableOpacity style={styles.dashboardButton} onPress={handleBackToDashboard}>
            <Text style={styles.dashboardButtonText}>Back to Doctor Dashboard</Text>
          </TouchableOpacity>
        </View>
      )}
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
  doctorCard: {
    backgroundColor: '#ffffff',
    marginHorizontal: 20,
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
    marginBottom: 120,
  },
  doctorHeader: {
    marginBottom: 24,
  },
  doctorName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1e293b',
    fontFamily: 'Arial, sans-serif',
    marginBottom: 4,
  },
  deviceName: {
    fontSize: 14,
    color: '#64748b',
    fontFamily: 'Arial, sans-serif',
    marginBottom: 16,
  },
  batteryContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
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
    backgroundColor: '#ef4444',
    borderRadius: 4,
  },
  batteryText: {
    fontSize: 14,
    color: '#64748b',
    fontFamily: 'Arial, sans-serif',
    minWidth: 40,
    textAlign: 'right',
  },
  detailsSection: {
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    paddingTop: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1e293b',
    fontFamily: 'Arial, sans-serif',
    marginBottom: 16,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  detailLabel: {
    fontSize: 14,
    color: '#94a3b8',
    fontFamily: 'Arial, sans-serif',
    flex: 1,
  },
  detailValue: {
    fontSize: 14,
    color: '#1e293b',
    fontFamily: 'Arial, sans-serif',
    fontWeight: '600',
    flex: 1,
    textAlign: 'right',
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
    gap: 12,
  },
  rejectButton: {
    backgroundColor: '#ef4444',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: '#ef4444',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  rejectButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ffffff',
    fontFamily: 'Arial, sans-serif',
  },
  authorizeButton: {
    backgroundColor: '#22c55e',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: '#22c55e',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  authorizeButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ffffff',
    fontFamily: 'Arial, sans-serif',
  },
  statusCard: {
    backgroundColor: '#ffffff',
    marginHorizontal: 20,
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    shadowColor: '#000000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
    marginBottom: 20,
  },
  successCard: {
    borderWidth: 2,
    borderColor: '#22c55e',
  },
  rejectedCard: {
    borderWidth: 2,
    borderColor: '#ef4444',
  },
  successIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#22c55e',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  successIconText: {
    fontSize: 32,
    color: '#ffffff',
    fontWeight: 'bold',
  },
  rejectedIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#ef4444',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  rejectedIconText: {
    fontSize: 32,
    color: '#ffffff',
    fontWeight: 'bold',
  },
  statusTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1e293b',
    fontFamily: 'Arial, sans-serif',
    marginTop: 16,
    marginBottom: 12,
    textAlign: 'center',
  },
  statusMessage: {
    fontSize: 14,
    color: '#64748b',
    fontFamily: 'Arial, sans-serif',
    textAlign: 'center',
    lineHeight: 22,
  },
  backButton2: {
    backgroundColor: '#3b82f6',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: '#3b82f6',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  backButtonText2: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ffffff',
    fontFamily: 'Arial, sans-serif',
  },
  dashboardButton: {
    backgroundColor: '#3b82f6',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: '#3b82f6',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  dashboardButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ffffff',
    fontFamily: 'Arial, sans-serif',
  },
});
