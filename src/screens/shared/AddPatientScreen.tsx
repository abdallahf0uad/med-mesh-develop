import { Fonts } from '../../../constants/Fonts';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  Alert,
  ActivityIndicator,
  ScrollView,
  Modal,
  FlatList,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import DatePickerModal from '../../../components/DatePickerModal';
import { BackButton } from '../../../components/BackButton';
import { useDatabase } from '../../hooks/useDatabase';
import { useAuth } from '../../context/AuthContext';
import { scaleSize, useResponsive } from '../../utils/responsive';
import { parseDateOfBirth, toIsoDateString } from '../../utils/dates';
import { generateDeviceNumber } from '../../utils/deviceNumber';
import {
  firstError,
  normalizeName,
  sanitizeText,
  validateDateOfBirth,
  validateEmail,
  validateName,
  validateOptionalText,
  validatePhone,
} from '../../utils/validation';
import { AppRole, PatientProfileFormData } from '../../types/profile';
import { User } from '../../database/types';

export interface AddPatientScreenProps {
  role: AppRole;
}

const EMPTY_FORM: PatientProfileFormData = {
  firstName: '',
  middleName: '',
  lastName: '',
  dateOfBirth: '',
  gender: '',
  phoneNumber: '',
  email: '',
  address: '',
  medicalHistory: '',
};

export default function AddPatientScreen({ role }: AddPatientScreenProps) {
  const router = useRouter();
  const {
    repositories,
    currentUser,
    isInitializing,
    isInitialized,
    initializeDatabase,
    refreshCurrentUser,
    error: databaseError,
  } = useDatabase();
  const { setupRole, isAuthenticated } = useAuth();
  const { scale } = useResponsive();
  const [genderModalVisible, setGenderModalVisible] = useState(false);
  const [dobPickerVisible, setDobPickerVisible] = useState(false);

  const isDoctor = role === 'doctor';
  const genderOptions = ['Male', 'Female'];

  const [formData, setFormData] = useState<PatientProfileFormData>(EMPTY_FORM);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<boolean>(false);
  const [nameErrors, setNameErrors] = useState<{
    firstName: string | null;
    middleName: string | null;
    lastName: string | null;
  }>({ firstName: null, middleName: null, lastName: null });

  const title = isDoctor ? 'Add New Patient' : 'Add Patient';
  const description = isDoctor ? "Enter the patient's information below." : undefined;
  const successMessage = isDoctor
    ? '✓ Patient added successfully!'
    : '✓ Patient information saved successfully!';
  const submitLabel = isDoctor ? 'Save Patient' : 'Continue';
  const successLabel = isDoctor ? '✓ Success!' : 'Saved!';

  const handleInputChange = (field: keyof PatientProfileFormData, value: string) => {
    setFormData(prev => ({
      ...prev,
      [field]: value,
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

  const handleCancel = () => {
    if (isDoctor) {
      router.back();
    } else {
      router.push('/onboarding');
    }
  };

  const handleSubmit = async () => {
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

    if (isDoctor && !currentUser) {
      Alert.alert('Error', 'User profile is not ready yet. Please complete setup and try again.');
      return;
    }

    // --- Access control: never overwrite a profile we did not start --------
    let existingOwner: User | null = null;
    if (!isDoctor) {
      try {
        existingOwner = await repositories.user.getDeviceUser();
      } catch {
        Alert.alert('Error', 'Could not read the existing profile. Please try again.');
        return;
      }

      if (existingOwner) {
        if (existingOwner.role !== 'patient') {
          Alert.alert(
            'Different Profile Type',
            'This device is already registered with a doctor profile.'
          );
          return;
        }

        const allowedToEdit = isAuthenticated || setupRole === 'patient';
        if (!allowedToEdit) {
          Alert.alert(
            'Profile Already Exists',
            'Sign in with your password before changing this profile.'
          );
          router.replace('/onboarding');
          return;
        }
      }
    }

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
      validateOptionalText(formData.medicalHistory, 'Medical history', 500)
    );

    if (validationMessage) {
      Alert.alert('Invalid Information', validationMessage);
      return;
    }

    if (!formData.gender) {
      Alert.alert('Missing Information', 'Please select a gender.');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      setSuccess(false);

      const dob = parseDateOfBirth(formData.dateOfBirth) ?? undefined;
      const firstName = normalizeName(formData.firstName);
      const middleName = normalizeName(formData.middleName) || undefined;
      const lastName = normalizeName(formData.lastName);
      const phoneNumber = sanitizeText(formData.phoneNumber);
      const email = sanitizeText(formData.email) || undefined;
      const address = sanitizeText(formData.address) || undefined;
      const medicalHistory = sanitizeText(formData.medicalHistory) || undefined;

      // Reuse the existing device id when re-saving, so old records stay linked.
      const deviceId = isDoctor
        ? currentUser!.deviceId
        : existingOwner?.deviceId ?? generateDeviceNumber();

      const patientData = {
        firstName,
        middleName,
        lastName,
        dateOfBirth: dob,
        patientIdentifiers: [
          ...(email ? [{ type: 'email' as const, value: email }] : []),
          { type: 'phone' as const, value: phoneNumber },
        ],
        createdBy: deviceId,
        metadata: {
          notes: `Phone: ${phoneNumber}, Email: ${email || 'Not provided'}, Address: ${
            address || 'Not provided'
          }, Medical History: ${medicalHistory || 'Not provided'}`,
        },
      };

      await repositories.patient.createPatient(patientData);

      if (!isDoctor) {
        await repositories.user.createOrUpdateUser({
          firstName,
          middleName,
          lastName,
          role: 'patient',
          deviceId,
          dateOfBirth: dob ? toIsoDateString(dob) : undefined,
        });
        await refreshCurrentUser();
      }

      setLoading(false);
      setSuccess(true);
      setError(null);

      setTimeout(() => {
        router.push(isDoctor ? '/doctor/dashboard' : '/patient/create-password');
      }, 1500);
    } catch (err) {
      setError(
        `Failed to create patient: ${
          err instanceof Error ? err.message : 'Unknown error'
        }. Please try again.`
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView style={styles.scrollView}>
        {/* Header */}
        <View style={[styles.header, { padding: scaleSize(16, scale) }]}>
          <BackButton floating />
          <Text style={styles.title}>{title}</Text>
          {description ? <Text style={styles.description}>{description}</Text> : null}
        </View>

        {error && (
          <View style={styles.errorContainer}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        {success && (
          <View style={styles.successContainer}>
            <Text style={styles.successText}>{successMessage}</Text>
          </View>
        )}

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
              autoComplete="name-given"
              textContentType="givenName"
              editable={!loading}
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
              autoComplete="name-middle"
              textContentType="middleName"
              editable={!loading}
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
              autoComplete="name-family"
              textContentType="familyName"
              editable={!loading}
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
              disabled={loading}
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
              disabled={loading}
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
              autoComplete="tel"
              textContentType="telephoneNumber"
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
              autoComplete="email"
              textContentType="emailAddress"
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
              autoComplete="street-address"
              textContentType="fullStreetAddress"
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
          onPress={handleCancel}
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
            <Text style={styles.submitButtonText}>{successLabel}</Text>
          ) : (
            <Text style={styles.submitButtonText}>{submitLabel}</Text>
          )}
        </TouchableOpacity>
      </View>

      {/* Date of Birth Calendar */}
      <DatePickerModal
        visible={dobPickerVisible}
        value={formData.dateOfBirth}
        title="Date of Birth"
        maximumDate={new Date()}
        onClose={() => setDobPickerVisible(false)}
        onSelect={(date) => handleInputChange('dateOfBirth', date)}
      />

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
  description: {
    fontSize: 16,
    textAlign: 'center',
    color: '#5A7378',
    fontFamily: Fonts.system,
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
    color: '#D64545',
    fontSize: 14,
    textAlign: 'center',
    fontFamily: Fonts.system,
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
    color: '#16A085',
    fontSize: 14,
    textAlign: 'center',
    fontFamily: Fonts.system,
    fontWeight: '600',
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
  buttonRow: {
    flexDirection: 'row',
    gap: 16,
    margin: 16,
    marginBottom: 32,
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
  buttonDisabled: {
    backgroundColor: '#D6E6E8',
    shadowOpacity: 0,
    elevation: 0,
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
