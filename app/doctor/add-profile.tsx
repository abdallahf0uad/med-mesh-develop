import { Fonts } from '../../constants/Fonts';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View, ScrollView, Modal, FlatList, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import DatePickerModal from '../../components/DatePickerModal';
import { useAuth } from '../../src/context/AuthContext';
import { useDatabase } from '../../src/context/DatabaseContext';
import { scaleSize, useResponsive } from '../../src/utils/responsive';
import { parseDateOfBirth, toIsoDateString } from '../../src/utils/dates';
import { generateDeviceNumber } from '../../src/utils/deviceNumber';
import {
  firstError,
  normalizeName,
  sanitizeText,
  validateDateOfBirth,
  validateEmail,
  validateName,
  validateOptionalText,
  validatePhone,
} from '../../src/utils/validation';

export default function AddDoctorProfile() {
  const router = useRouter();
  const { setupRole, isAuthenticated } = useAuth();
  const {
    repositories,
    isInitialized,
    isInitializing,
    initializeDatabase,
    refreshCurrentUser,
    error: databaseError,
  } = useDatabase();
  const { scale } = useResponsive();
  const [genderModalVisible, setGenderModalVisible] = useState(false);
  const [specialtyModalVisible, setSpecialtyModalVisible] = useState(false);
  const [dobPickerVisible, setDobPickerVisible] = useState(false);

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

  const [nameErrors, setNameErrors] = useState<{
    firstName: string | null;
    middleName: string | null;
    lastName: string | null;
  }>({ firstName: null, middleName: null, lastName: null });

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));

    // Clear the inline error for a name as soon as the user edits it.
    if (field === 'firstName') {
      setNameErrors(prev => ({ ...prev, firstName: null }));
    } else if (field === 'middleName') {
      setNameErrors(prev => ({ ...prev, middleName: null }));
    } else if (field === 'lastName') {
      setNameErrors(prev => ({ ...prev, lastName: null }));
    }
  };

  const handleSubmit = async () => {
    // --- Names: one shared rule, shown inline under each field ------------
    const firstNameError = validateName(formData.firstName, 'First name');
    const middleNameError = validateName(formData.middleName, 'Middle name', false);
    const lastNameError = validateName(formData.lastName, 'Last name');

    if (firstNameError || middleNameError || lastNameError) {
      setNameErrors({
        firstName: firstNameError,
        middleName: middleNameError,
        lastName: lastNameError,
      });
      return;
    }
    setNameErrors({ firstName: null, middleName: null, lastName: null });

    // --- Field validation (format, length, dates) -------------------------
    const validationMessage = firstError(
      validateDateOfBirth(formData.dateOfBirth),
      validatePhone(formData.phoneNumber),
      validateEmail(formData.email),
      validateOptionalText(formData.address, 'Address', 200),
      validateOptionalText(formData.licenseNumber, 'License number', 60),
      validateOptionalText(formData.hospitalClinic, 'Hospital or clinic', 120),
      validateOptionalText(formData.certifications, 'Certifications', 500),
      validateOptionalText(formData.bio, 'Professional bio', 500)
    );

    if (validationMessage) {
      Alert.alert('Invalid Information', validationMessage);
      return;
    }

    if (!formData.gender) {
      Alert.alert('Missing Information', 'Please select a gender.');
      return;
    }
    if (!formData.specialty) {
      Alert.alert('Missing Information', 'Please select a specialty.');
      return;
    }

    const years = sanitizeText(formData.yearsOfExperience);
    if (years && (!/^\d{1,2}$/.test(years) || Number(years) > 80)) {
      Alert.alert('Invalid Information', 'Years of experience must be a number between 0 and 80.');
      return;
    }

    try {
      if (!repositories || !isInitialized) {
        if (isInitializing) {
          Alert.alert('Database Starting', 'Database is still initializing. Please wait a moment and try again.');
          return;
        }
        try {
          await initializeDatabase();
        } catch {
          // The error state below reports the failure to the user.
        }
      }

      if (!repositories) {
        Alert.alert('Error', databaseError || 'Database not initialized. Please try again.');
        return;
      }

      const userRepo = repositories.user;

      // --- Access control: never overwrite a profile we did not start -----
      const existingOwner = await userRepo.getDeviceUser();
      if (existingOwner) {
        if (existingOwner.role !== 'doctor') {
          Alert.alert(
            'Different Profile Type',
            'This device is already registered with a patient profile.'
          );
          return;
        }

        const allowedToEdit = isAuthenticated || setupRole === 'doctor';
        if (!allowedToEdit) {
          Alert.alert(
            'Profile Already Exists',
            'Sign in with your password before changing this profile.'
          );
          router.replace('/onboarding');
          return;
        }
      }

      // Keep the original device id so previously created records stay linked.
      const deviceId = existingOwner?.deviceId ?? generateDeviceNumber();
      const dateOfBirth = parseDateOfBirth(formData.dateOfBirth);
      const dateOfBirthValue = dateOfBirth ? toIsoDateString(dateOfBirth) : undefined;

      // Create or update the doctor user with the sanitised profile.
      await userRepo.createOrUpdateUser({
        firstName: normalizeName(formData.firstName),
        middleName: normalizeName(formData.middleName) || undefined,
        lastName: normalizeName(formData.lastName),
        role: 'doctor',
        deviceId,
        dateOfBirth: dateOfBirthValue,
        gender: formData.gender || undefined,
        phoneNumber: sanitizeText(formData.phoneNumber),
        email: sanitizeText(formData.email) || undefined,
        address: sanitizeText(formData.address) || undefined,
        licenseNumber: sanitizeText(formData.licenseNumber) || undefined,
        specialty: formData.specialty || undefined,
        yearsOfExperience: years || undefined,
        hospitalClinic: sanitizeText(formData.hospitalClinic) || undefined,
        medicalLicense: sanitizeText(formData.medicalLicense) || undefined,
        certifications: sanitizeText(formData.certifications) || undefined,
        bio: sanitizeText(formData.bio) || undefined,
      });

      // Make the fresh profile visible to the rest of the app.
      await refreshCurrentUser();
    } catch (error) {
      console.error('Error saving doctor profile:', error);
      Alert.alert('Error', 'Failed to save doctor profile. Please try again.');
      return;
    }

    router.push('/doctor/create-password');
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView style={styles.scrollView}>
        {/* Header */}
        <View style={[styles.header, { padding: scaleSize(16, scale) }]}>
          <Text style={styles.title}>Create Doctor Profile</Text>
          <Text style={styles.subtitle}>
            Set up your professional profile to get started
          </Text>
        </View>

        {/* Personal Information */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Personal Information</Text>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>First Name *</Text>
            <TextInput
              style={[styles.input, nameErrors.firstName ? styles.inputInvalid : null]}
              value={formData.firstName}
              onChangeText={(value) => handleInputChange('firstName', value)}
              placeholder="Enter first name"
            />
            {nameErrors.firstName ? (
              <Text style={styles.inputErrorText}>{nameErrors.firstName}</Text>
            ) : null}
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Middle Name (Optional)</Text>
            <TextInput
              style={[styles.input, nameErrors.middleName ? styles.inputInvalid : null]}
              value={formData.middleName}
              onChangeText={(value) => handleInputChange('middleName', value)}
              placeholder="Enter middle name"
            />
            {nameErrors.middleName ? (
              <Text style={styles.inputErrorText}>{nameErrors.middleName}</Text>
            ) : null}
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Last Name *</Text>
            <TextInput
              style={[styles.input, nameErrors.lastName ? styles.inputInvalid : null]}
              value={formData.lastName}
              onChangeText={(value) => handleInputChange('lastName', value)}
              placeholder="Enter last name"
            />
            {nameErrors.lastName ? (
              <Text style={styles.inputErrorText}>{nameErrors.lastName}</Text>
            ) : null}
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Date of Birth *</Text>
            <TouchableOpacity
              style={styles.dateInput}
              onPress={() => setDobPickerVisible(true)}
              accessibilityRole="button"
              accessibilityLabel="Select date of birth"
            >
              <Text
                style={[styles.dateInputText, !formData.dateOfBirth && styles.dateInputPlaceholder]}
              >
                {formData.dateOfBirth || 'DD/MM/YYYY'}
              </Text>
              <Text style={styles.dateInputIcon}>📅</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Gender *</Text>
            <TouchableOpacity
              style={styles.dropdownButton}
              onPress={() => setGenderModalVisible(true)}
            >
              <Text style={[
                styles.dropdownButtonText,
                !formData.gender && { color: '#5A7378' }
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
                !formData.specialty && { color: '#5A7378' }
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
        <TouchableOpacity style={styles.submitButton} onPress={handleSubmit}>
          <Text style={styles.submitButtonText}>Continue</Text>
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

      {/* Date of Birth Calendar */}
      <DatePickerModal
        visible={dobPickerVisible}
        value={formData.dateOfBirth}
        title="Date of Birth"
        maximumDate={new Date()}
        onClose={() => setDobPickerVisible(false)}
        onSelect={(date) => handleInputChange('dateOfBirth', date)}
      />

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
    </KeyboardAvoidingView>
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
    alignItems: 'center',
    padding: 24,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#D6E6E8',
    shadowColor: '#12343B',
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
    color: '#12343B',
    fontFamily: Fonts.system,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    textAlign: 'center',
    color: '#5A7378',
    lineHeight: 22,
  },
  section: {
    backgroundColor: '#ffffff',
    margin: 16,
    padding: 24,
    borderRadius: 16,
    shadowColor: '#12343B',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 5,
    borderWidth: 1,
    borderColor: '#D6E6E8',
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 20,
    color: '#12343B',
    fontFamily: Fonts.system,
    paddingBottom: 12,
    borderBottomWidth: 2,
    borderBottomColor: '#D6E6E8',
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
    color: '#12343B',
    fontFamily: Fonts.system,
  },
  input: {
    borderWidth: 1,
    borderColor: '#D6E6E8',
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    backgroundColor: '#ffffff',
    fontFamily: Fonts.system,
    color: '#12343B',
    shadowColor: '#12343B',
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
  inputInvalid: {
    borderColor: '#D64545',
  },
  inputErrorText: {
    marginTop: 6,
    color: '#D64545',
    fontSize: 13,
    fontFamily: Fonts.system,
  },
  dateInput: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#D6E6E8',
    borderRadius: 12,
    padding: 16,
    backgroundColor: '#ffffff',
    shadowColor: '#12343B',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
  },
  dateInputText: {
    fontSize: 16,
    color: '#12343B',
    fontFamily: Fonts.system,
  },
  dateInputPlaceholder: {
    color: '#5A7378',
  },
  dateInputIcon: {
    fontSize: 16,
  },
  dropdownButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#D6E6E8',
    borderRadius: 12,
    padding: 16,
    backgroundColor: '#ffffff',
    shadowColor: '#12343B',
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
    color: '#12343B',
    fontFamily: Fonts.system,
  },
  dropdownArrow: {
    fontSize: 14,
    color: '#5A7378',
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 16,
    margin: 16,
  },
  cancelButton: {
    backgroundColor: '#5A7378',
    flex: 1,
    paddingVertical: 18,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: '#12343B',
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
    fontFamily: Fonts.system,
    letterSpacing: 0.5,
  },
  submitButton: {
    backgroundColor: '#0F8B8D',
    flex: 1,
    paddingVertical: 18,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: '#0F8B8D',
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
    fontFamily: Fonts.system,
    letterSpacing: 0.5,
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
    shadowColor: '#12343B',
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
    color: '#12343B',
    textAlign: 'center',
  },
  modalItem: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#D6E6E8',
  },
  modalItemText: {
    fontSize: 16,
    color: '#12343B',
    textAlign: 'center',
  },
  modalCancelButton: {
    marginTop: 8,
    padding: 16,
    backgroundColor: '#5A7378',
    borderRadius: 8,
    alignItems: 'center',
  },
  modalCancelButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
});