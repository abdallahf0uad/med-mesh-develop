import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Image, StyleSheet, Text, TextInput, TouchableOpacity, View, ScrollView, Modal, FlatList, Alert, ActivityIndicator } from 'react-native';
import { useDatabase } from '../../src/hooks/useDatabase';
import { PouchPatientRepository, PouchUserRepository } from '../../src/database/repositories';
import { PatientDocument, UserDocument } from '../../src/database/types/pouchdb';

export default function PatientScreen() {
  const router = useRouter();
  const { repositories, currentUser, isInitializing, isInitialized, initializeDatabase, error: databaseError } = useDatabase();
  const [genderModalVisible, setGenderModalVisible] = useState(false);

  const genderOptions = ['Male', 'Female'];

  const [formData, setFormData] = useState({
    firstName: '',
    middleName: '',
    lastName: '',
    dateOfBirth: '',
    gender: '',
    phoneNumber: '',
    email: '',
    address: '',
    medicalHistory: '',
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<boolean>(false);

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  
  const handleSubmit = async () => {
    console.log('handleSubmit called');
    console.log('repositories:', repositories);
    console.log('currentUser:', currentUser);

    if (!repositories || !isInitialized) {
      if (isInitializing) {
        Alert.alert('Database Starting', 'Database is still initializing. Please wait a moment and try again.');
        return;
      }

      try {
        await initializeDatabase();
      } catch (reinitializeError) {
        console.error('Database reinitialization failed:', reinitializeError);
      }
    }

    if (!repositories) {
      console.log('Database not available');
      Alert.alert('Error', databaseError || 'Database not initialized. Please try again.');
      return;
    }

    // Validate required fields
    const requiredFields = [
      { field: 'firstName', name: 'First Name' },
      { field: 'lastName', name: 'Last Name' },
      { field: 'dateOfBirth', name: 'Date of Birth' },
      { field: 'gender', name: 'Gender' },
      { field: 'phoneNumber', name: 'Phone Number' },
    ];

    const missingFields = requiredFields.filter(
      ({ field }) => !formData[field as keyof typeof formData]
    );

    if (missingFields.length > 0) {
      const fieldNames = missingFields.map(({ name }) => name).join(', ');
      Alert.alert('Missing Information', `Please fill in the following required fields: ${fieldNames}`);
      return;
    }

    try {
      console.log('Starting patient creation process...');
      setLoading(true);
      setError(null);
      setSuccess(false);
      console.log('Loading state set to true, error and success cleared');

      // Parse date of birth if provided. Use explicit MM/DD/YYYY parsing because
      // Hermes (RN's JS engine) returns NaN for `new Date("MM/DD/YYYY")` — only V8
      // (web) parses that format leniently.
      let dob = undefined;
      if (formData.dateOfBirth.trim()) {
        const parts = formData.dateOfBirth.split('/');
        if (parts.length === 3) {
          const [mm, dd, yyyy] = parts.map(Number);
          dob = new Date(yyyy, mm - 1, dd);
        }
        if (!dob || isNaN(dob.getTime())) {
          Alert.alert('Error', 'Please enter a valid date of birth');
          return;
        }
      }

      console.log('Creating patient data:', {
        firstName: formData.firstName.trim(),
        lastName: formData.lastName.trim(),
        dateOfBirth: dob
      });

      // Generate a device ID for this patient user record
      const deviceId = 'patient-' + Date.now() + '-' + Math.random().toString(36).substr(2, 9);

      // Create the patient with PouchDB structure matching PatientDocument interface
      const patientData = {
        firstName: formData.firstName.trim(),
        middleName: formData.middleName.trim() || undefined,
        lastName: formData.lastName.trim(),
        dateOfBirth: dob,
        patientIdentifiers: [
          ...(formData.email ? [{ type: 'email' as const, value: formData.email.trim() }] : []),
          { type: 'phone' as const, value: formData.phoneNumber.trim() }
        ],
        createdBy: deviceId,
        metadata: {
          notes: `Phone: ${formData.phoneNumber}, Email: ${formData.email || 'Not provided'}, Address: ${formData.address || 'Not provided'}, Medical History: ${formData.medicalHistory || 'Not provided'}`,
        },
      };

      console.log('Patient data structure:', JSON.stringify(patientData, null, 2));

      // Use repositories from database context
      const newPatient = await repositories.patient.createPatient(patientData);
      console.log('Patient created successfully:', newPatient);

      // Create user record for the patient
      const userData = {
        firstName: formData.firstName.trim(),
        middleName: formData.middleName.trim() || undefined,
        lastName: formData.lastName.trim(),
        role: 'patient' as const,
        deviceId: deviceId,
        isActive: true,
      };

      await repositories.user.createOrUpdateUser(userData);
      console.log('User record created successfully');

      // Clear loading state, show success message and navigate
      setLoading(false);
      setSuccess(true);
      setError(null);
      console.log('Patient creation completed successfully');

      // Show brief success message and navigate
      setTimeout(() => {
        router.push('/patient/create-password');
      }, 1500);
    } catch (err) {
      console.error('Failed to create patient:', err);
      console.error('Error details:', err instanceof Error ? err.message : String(err));
      setError(`Failed to create patient: ${err instanceof Error ? err.message : 'Unknown error'}. Please try again.`);
    } finally {
      setLoading(false);
      console.log('In finally block, loading set to false');
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView style={styles.scrollView}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>Add Patient</Text>
        </View>

        {error && (
          <View style={styles.errorContainer}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        {success && (
          <View style={styles.successContainer}>
            <Text style={styles.successText}>✓ Patient information saved successfully!</Text>
          </View>
        )}

        {/* Personal Information */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Personal Information</Text>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>First Name *</Text>
            <TextInput
              style={styles.input}
              value={formData.firstName}
              onChangeText={(value) => handleInputChange('firstName', value)}
              placeholder="Enter first name"
              editable={!loading}
            />
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Middle Name (Optional)</Text>
            <TextInput
              style={styles.input}
              value={formData.middleName}
              onChangeText={(value) => handleInputChange('middleName', value)}
              placeholder="Enter middle name"
              editable={!loading}
            />
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Last Name *</Text>
            <TextInput
              style={styles.input}
              value={formData.lastName}
              onChangeText={(value) => handleInputChange('lastName', value)}
              placeholder="Enter last name"
              editable={!loading}
            />
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Date of Birth *</Text>
            <TextInput
              style={styles.input}
              value={formData.dateOfBirth}
              onChangeText={(value) => handleInputChange('dateOfBirth', value)}
              placeholder="MM/DD/YYYY"
              editable={!loading}
            />
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Gender *</Text>
            <TouchableOpacity
              style={styles.dropdownButton}
              onPress={() => setGenderModalVisible(true)}
              disabled={loading}
            >
              <Text style={[
                styles.dropdownButtonText,
                !formData.gender && { color: '#999' }
              ]}>
                {formData.gender || 'Select Gender'}
              </Text>
              <Text style={styles.dropdownArrow}>▼</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Phone Number *</Text>
            <TextInput
              style={styles.input}
              value={formData.phoneNumber}
              onChangeText={(value) => handleInputChange('phoneNumber', value)}
              placeholder="(555) 123-4567"
              keyboardType="phone-pad"
              editable={!loading}
            />
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Email Address</Text>
            <TextInput
              style={styles.input}
              value={formData.email}
              onChangeText={(value) => handleInputChange('email', value)}
              placeholder="patient@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              editable={!loading}
            />
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Address (Optional)</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={formData.address}
              onChangeText={(value) => handleInputChange('address', value)}
              placeholder="Enter street address, city, state, zip code"
              multiline
              numberOfLines={3}
              editable={!loading}
            />
          </View>

        </View>

        {/* Medical Information */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Medical Information</Text>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Medical History</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={formData.medicalHistory}
              onChangeText={(value) => handleInputChange('medicalHistory', value)}
              placeholder="Enter relevant medical history"
              multiline
              numberOfLines={4}
              editable={!loading}
            />
          </View>

        </View>

      </ScrollView>

      {/* Button Row — outside ScrollView so taps always register */}
      <View style={styles.buttonRow}>
        <TouchableOpacity
          style={[styles.cancelButton, loading && styles.buttonDisabled]}
          onPress={() => router.push('/onboarding')}
          disabled={loading}
        >
          <Text style={styles.cancelButtonText}>Cancel</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.submitButton, (loading || success) && styles.buttonDisabled]}
          onPress={handleSubmit}
          disabled={loading || success}
        >
          {loading ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : success ? (
            <Text style={styles.submitButtonText}>Saved!</Text>
          ) : (
            <Text style={styles.submitButtonText}>Continue</Text>
          )}
        </TouchableOpacity>
      </View>

      {/* Gender Selection Modal */}
      <Modal
        visible={genderModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setGenderModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Select Gender</Text>
            <FlatList
              data={genderOptions}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.modalItem}
                  onPress={() => {
                    handleInputChange('gender', item);
                    setGenderModalVisible(false);
                  }}
                >
                  <Text style={styles.modalItemText}>{item}</Text>
                </TouchableOpacity>
              )}
              keyExtractor={(item) => item}
            />
            <TouchableOpacity
              style={styles.modalCancelButton}
              onPress={() => setGenderModalVisible(false)}
            >
              <Text style={styles.modalCancelButtonText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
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
  buttonRow: {
    flexDirection: 'row',
    gap: 16,
    margin: 16,
  },
  cancelButton: {
    backgroundColor: '#6b7280',
    flex: 1,
    paddingVertical: 18,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: '#000000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  cancelButtonText: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '700',
    fontFamily: 'Arial, sans-serif',
    letterSpacing: 0.5,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#1e293b',
    fontFamily: 'Arial, sans-serif',
  },
  errorContainer: {
    backgroundColor: '#fee2e2',
    padding: 16,
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#fecaca',
  },
  errorText: {
    color: '#dc2626',
    fontSize: 14,
    textAlign: 'center',
    fontFamily: 'Arial, sans-serif',
  },
  successContainer: {
    backgroundColor: '#dcfce7',
    padding: 16,
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#bbf7d0',
  },
  successText: {
    color: '#16a34a',
    fontSize: 14,
    textAlign: 'center',
    fontFamily: 'Arial, sans-serif',
    fontWeight: '600',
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
    marginBottom: 20,
    color: '#1e293b',
    fontFamily: 'Arial, sans-serif',
    paddingBottom: 12,
    borderBottomWidth: 2,
    borderBottomColor: '#e2e8f0',
  },
  inputRow: {
    flexDirection: 'row',
    gap: 16,
  },
  inputContainer: {
    flex: 1,
    marginBottom: 20,
  },
  label: {
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 8,
    color: '#475569',
    fontFamily: 'Arial, sans-serif',
  },
  input: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    backgroundColor: '#ffffff',
    fontFamily: 'Arial, sans-serif',
    color: '#1e293b',
    shadowColor: '#000000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
  },
  textArea: {
    height: 100,
    textAlignVertical: 'top',
  },
  submitButton: {
    backgroundColor: '#3b82f6',
    flex: 1,
    paddingVertical: 18,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: '#3b82f6',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  submitButtonText: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '700',
    fontFamily: 'Arial, sans-serif',
    letterSpacing: 0.5,
  },
  buttonDisabled: {
    backgroundColor: '#cccccc',
    shadowOpacity: 0,
    elevation: 0,
  },
  dropdownButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    padding: 16,
    backgroundColor: '#ffffff',
    shadowColor: '#000000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
  },
  dropdownButtonText: {
    fontSize: 16,
    color: '#1e293b',
    fontFamily: 'Arial, sans-serif',
  },
  dropdownArrow: {
    fontSize: 14,
    color: '#64748b',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 20,
    width: '80%',
    maxHeight: '50%',
    shadowColor: '#000000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 8,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 16,
    color: '#1e293b',
    textAlign: 'center',
  },
  modalItem: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  modalItemText: {
    fontSize: 16,
    color: '#1e293b',
    textAlign: 'center',
  },
  modalCancelButton: {
    marginTop: 8,
    padding: 16,
    backgroundColor: '#6b7280',
    borderRadius: 8,
    alignItems: 'center',
  },
  modalCancelButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
});
