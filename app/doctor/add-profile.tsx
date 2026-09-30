import { useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View, ScrollView, Modal, FlatList, Alert } from 'react-native';
import { DatabaseService } from '../../src/database/services/DatabaseService';
import { PouchUserRepository } from '../../src/database/repositories';

export default function AddDoctorProfile() {
  const router = useRouter();
  const [genderModalVisible, setGenderModalVisible] = useState(false);
  const [specialtyModalVisible, setSpecialtyModalVisible] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const dbReady = useRef(false);

  useEffect(() => {
    DatabaseService.getInstance().initialize().then(() => {
      dbReady.current = true;
    }).catch(err => console.error('DB init failed:', err));
  }, []);

  const genderOptions = ['Male', 'Female'];
  const specialtyOptions = [
    'Cardiology',
    'Dermatology',
    'Endocrinology',
    'Gastroenterology',
    'General Practice',
    'Internal Medicine',
    'Neurology',
    'Obstetrics & Gynecology',
    'Ophthalmology',
    'Orthopedics',
    'Pediatrics',
    'Psychiatry',
    'Pulmonology',
    'Radiology',
    'Surgery',
    'Urology',
    'Other'
  ];

  const [formData, setFormData] = useState({
    firstName: '',
    middleName: '',
    lastName: '',
    dateOfBirth: '',
    gender: '',
    phoneNumber: '',
    email: '',
    address: '',
    licenseNumber: '',
    specialty: '',
    yearsOfExperience: '',
    hospitalClinic: '',
    medicalLicense: '',
    certifications: '',
    bio: '',
  });

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleSubmit = async () => {
    if (isSubmitting) return;
    setErrorMessage(null);

    // Validate required fields
    const requiredFields = [
      { field: 'firstName', name: 'First Name' },
      { field: 'lastName', name: 'Last Name' },
      { field: 'dateOfBirth', name: 'Date of Birth' },
      { field: 'gender', name: 'Gender' },
      { field: 'phoneNumber', name: 'Phone Number' },
      { field: 'specialty', name: 'Specialty' },
    ];

    const missingFields = requiredFields.filter(
      ({ field }) => !formData[field as keyof typeof formData]
    );

    if (missingFields.length > 0) {
      const fieldNames = missingFields.map(({ name }) => name).join(', ');
      const message = `Please fill in the following required fields: ${fieldNames}`;
      // Alert.alert is a no-op on web, so always show an inline error too
      setErrorMessage(message);
      Alert.alert('Missing Information', message);
      return;
    }

    setIsSubmitting(true);
    try {
      if (!dbReady.current) {
        await DatabaseService.getInstance().initialize();
      }

      const userRepo = new PouchUserRepository();
      const deviceId = 'device-' + Date.now();

      // Create or update the doctor user with full profile
      await userRepo.createOrUpdateUser({
        firstName: formData.firstName,
        middleName: formData.middleName || undefined,
        lastName: formData.lastName,
        role: 'doctor',
        deviceId: deviceId,
        dateOfBirth: formData.dateOfBirth || undefined,
        gender: formData.gender || undefined,
        phoneNumber: formData.phoneNumber || undefined,
        email: formData.email || undefined,
        address: formData.address || undefined,
        licenseNumber: formData.licenseNumber || undefined,
        specialty: formData.specialty || undefined,
        yearsOfExperience: formData.yearsOfExperience || undefined,
        hospitalClinic: formData.hospitalClinic || undefined,
        medicalLicense: formData.medicalLicense || undefined,
        certifications: formData.certifications || undefined,
        bio: formData.bio || undefined,
      });
    } catch (error) {
      console.error('Error saving doctor profile:', error);
      const message = 'Failed to save doctor profile. Please try again.';
      // Alert.alert is a no-op on web, so always show an inline error too
      setErrorMessage(message);
      Alert.alert('Error', message);
      return;
    } finally {
      setIsSubmitting(false);
    }

    router.push('/doctor/create-password');
  };

  return (
    <View style={styles.container}>
      <ScrollView style={styles.scrollView}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>Create Doctor Profile</Text>
          <Text style={styles.subtitle}>
            Set up your professional profile to get started
          </Text>
        </View>

        {/* Validation / save errors — visible on all platforms incl. web */}
        {errorMessage ? (
          <View style={styles.errorBanner}>
            <Text style={styles.errorBannerText}>{errorMessage}</Text>
          </View>
        ) : null}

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
            />
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Middle Name (Optional)</Text>
            <TextInput
              style={styles.input}
              value={formData.middleName}
              onChangeText={(value) => handleInputChange('middleName', value)}
              placeholder="Enter middle name"
            />
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Last Name *</Text>
            <TextInput
              style={styles.input}
              value={formData.lastName}
              onChangeText={(value) => handleInputChange('lastName', value)}
              placeholder="Enter last name"
            />
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Date of Birth *</Text>
            <TextInput
              style={styles.input}
              value={formData.dateOfBirth}
              onChangeText={(value) => handleInputChange('dateOfBirth', value)}
              placeholder="MM/DD/YYYY"
            />
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Gender *</Text>
            <TouchableOpacity
              style={styles.dropdownButton}
              onPress={() => setGenderModalVisible(true)}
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
            />
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Email Address</Text>
            <TextInput
              style={styles.input}
              value={formData.email}
              onChangeText={(value) => handleInputChange('email', value)}
              placeholder="doctor@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Address (Optional)</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={formData.address}
              onChangeText={(value) => handleInputChange('address', value)}
              placeholder="Enter practice address, city, state, zip code"
              multiline
              numberOfLines={3}
            />
          </View>
        </View>

        {/* Professional Information */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Professional Information</Text>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Medical License Number</Text>
            <TextInput
              style={styles.input}
              value={formData.licenseNumber}
              onChangeText={(value) => handleInputChange('licenseNumber', value)}
              placeholder="Enter medical license number"
            />
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Specialty *</Text>
            <TouchableOpacity
              style={styles.dropdownButton}
              onPress={() => setSpecialtyModalVisible(true)}
            >
              <Text style={[
                styles.dropdownButtonText,
                !formData.specialty && { color: '#999' }
              ]}>
                {formData.specialty || 'Select Specialty'}
              </Text>
              <Text style={styles.dropdownArrow}>▼</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.inputRow}>
            <View style={styles.inputContainer}>
              <Text style={styles.label}>Years of Experience</Text>
              <TextInput
                style={styles.input}
                value={formData.yearsOfExperience}
                onChangeText={(value) => handleInputChange('yearsOfExperience', value)}
                placeholder="e.g., 5"
                keyboardType="numeric"
              />
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.label}>Hospital/Clinic</Text>
              <TextInput
                style={styles.input}
                value={formData.hospitalClinic}
                onChangeText={(value) => handleInputChange('hospitalClinic', value)}
                placeholder="Hospital or clinic name"
              />
            </View>
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Medical License State</Text>
            <TextInput
              style={styles.input}
              value={formData.medicalLicense}
              onChangeText={(value) => handleInputChange('medicalLicense', value)}
              placeholder="State where licensed"
            />
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Certifications (Optional)</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={formData.certifications}
              onChangeText={(value) => handleInputChange('certifications', value)}
              placeholder="List board certifications, additional qualifications"
              multiline
              numberOfLines={3}
            />
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Professional Bio (Optional)</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={formData.bio}
              onChangeText={(value) => handleInputChange('bio', value)}
              placeholder="Brief professional background and areas of expertise"
              multiline
              numberOfLines={4}
            />
          </View>
        </View>

      </ScrollView>

      {/* Button Row — outside ScrollView so taps always register */}
      <View style={styles.buttonRow}>
        <TouchableOpacity style={styles.cancelButton} onPress={() => router.push('/onboarding')}>
          <Text style={styles.cancelButtonText}>Cancel</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.submitButton, isSubmitting && styles.submitButtonDisabled]}
          onPress={handleSubmit}
          disabled={isSubmitting}
        >
          <Text style={styles.submitButtonText}>{isSubmitting ? 'Saving...' : 'Continue'}</Text>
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

      {/* Specialty Selection Modal */}
      <Modal
        visible={specialtyModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setSpecialtyModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Select Specialty</Text>
            <FlatList
              data={specialtyOptions}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.modalItem}
                  onPress={() => {
                    handleInputChange('specialty', item);
                    setSpecialtyModalVisible(false);
                  }}
                >
                  <Text style={styles.modalItemText}>{item}</Text>
                </TouchableOpacity>
              )}
              keyExtractor={(item) => item}
            />
            <TouchableOpacity
              style={styles.modalCancelButton}
              onPress={() => setSpecialtyModalVisible(false)}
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
  submitButtonDisabled: {
    backgroundColor: '#93c5fd',
  },
  errorBanner: {
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fca5a5',
    borderRadius: 12,
    padding: 14,
    marginHorizontal: 16,
    marginTop: 16,
  },
  errorBannerText: {
    color: '#b91c1c',
    fontSize: 15,
    fontWeight: '600',
    fontFamily: 'Arial, sans-serif',
    textAlign: 'center',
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