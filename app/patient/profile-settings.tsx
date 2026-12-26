import { Fonts } from '../../constants/Fonts';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View, ScrollView, TextInput, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { PouchUserRepository } from '../../src/database/repositories';
import { User } from '../../src/database/types';
import { parseDateOfBirth, toIsoDateString } from '../../src/utils/dates';
import { BackButton } from '../../components/BackButton';

interface ProfileFormData {
  firstName: string;
  middleName: string;
  lastName: string;
  email: string;
  phoneNumber: string;
  dateOfBirth: string;
  gender: string;
  address: string;
}

const EMPTY_PROFILE: ProfileFormData = {
  firstName: '',
  middleName: '',
  lastName: '',
  email: '',
  phoneNumber: '',
  dateOfBirth: '',
  gender: '',
  address: '',
};

const toFormData = (user: User): ProfileFormData => ({
  firstName: user.firstName || '',
  middleName: user.middleName || '',
  lastName: user.lastName || '',
  email: user.email || '',
  phoneNumber: user.phoneNumber || '',
  dateOfBirth: user.dateOfBirth || '',
  gender: user.gender || '',
  address: user.address || '',
});

export default function ProfileSettingsScreen() {
  const router = useRouter();
  const [deviceUser, setDeviceUser] = useState<User | null>(null);
  const [profileData, setProfileData] = useState<ProfileFormData>(EMPTY_PROFILE);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    loadProfile();
  }, []);

  const loadProfile = async () => {
    try {
      const userRepo = new PouchUserRepository();
      const loadedUser = await userRepo.getDeviceUser();
      setDeviceUser(loadedUser);
      if (loadedUser) {
        setProfileData(toFormData(loadedUser));
      }
    } catch {
      Alert.alert('Error', 'Could not load your profile.');
    } finally {
      setIsLoading(false);
    }
  };

  const updateField = (field: keyof ProfileFormData, value: string) => {
    setProfileData(prev => ({ ...prev, [field]: value }));
  };

  const handleSave = async () => {
    if (!deviceUser) {
      Alert.alert('Error', 'No profile found on this device.');
      return;
    }

    const firstName = profileData.firstName.trim();
    const lastName = profileData.lastName.trim();
    if (!firstName || !lastName) {
      Alert.alert('Error', 'First name and last name are required.');
      return;
    }

    const dateOfBirthRaw = profileData.dateOfBirth.trim();
    const parsedDateOfBirth = dateOfBirthRaw ? parseDateOfBirth(dateOfBirthRaw) : null;
    if (dateOfBirthRaw && !parsedDateOfBirth) {
      Alert.alert('Invalid Information', 'Enter a valid date of birth as YYYY-MM-DD or DD/MM/YYYY.');
      return;
    }

    setIsSaving(true);
    try {
      const userRepo = new PouchUserRepository();
      const saved = await userRepo.createOrUpdateUser({
        firstName,
        middleName: profileData.middleName.trim() || undefined,
        lastName,
        role: deviceUser.role,
        deviceId: deviceUser.deviceId,
        email: profileData.email.trim() || undefined,
        phoneNumber: profileData.phoneNumber.trim() || undefined,
        dateOfBirth: parsedDateOfBirth ? toIsoDateString(parsedDateOfBirth) : undefined,
        gender: profileData.gender.trim() || undefined,
        address: profileData.address.trim() || undefined,
        licenseNumber: deviceUser.licenseNumber,
        specialty: deviceUser.specialty,
        yearsOfExperience: deviceUser.yearsOfExperience,
        hospitalClinic: deviceUser.hospitalClinic,
        medicalLicense: deviceUser.medicalLicense,
        certifications: deviceUser.certifications,
        bio: deviceUser.bio,
      });

      setDeviceUser(saved);
      setProfileData(toFormData(saved));
      Alert.alert('Success', 'Profile information updated successfully!', [
        {
          text: 'OK',
          onPress: () => router.back(),
        },
      ]);
    } catch {
      Alert.alert('Error', 'Failed to save profile. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <View style={styles.centeredState}>
        <ActivityIndicator size="large" color="#0F8B8D" />
        <Text style={styles.stateText}>Loading profile...</Text>
      </View>
    );
  }

  if (!deviceUser) {
    return (
      <View style={styles.centeredState}>
        <Text style={styles.stateTitle}>No profile found</Text>
        <Text style={styles.stateText}>
          Complete onboarding to create your profile on this device.
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <BackButton />
        <Text style={styles.headerTitle}>Profile Settings</Text>
        <TouchableOpacity
          style={styles.saveButton}
          onPress={handleSave}
          disabled={isSaving}
        >
          <Text style={styles.saveButtonText}>{isSaving ? 'Saving...' : 'Save'}</Text>
        </TouchableOpacity>
      </View>

      {/* Form Content */}
      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Personal Information */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Personal Information</Text>

          <View style={styles.row}>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>First Name</Text>
              <TextInput
                style={styles.input}
                value={profileData.firstName}
                onChangeText={(text) => updateField('firstName', text)}
              />
            </View>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Last Name</Text>
              <TextInput
                style={styles.input}
                value={profileData.lastName}
                onChangeText={(text) => updateField('lastName', text)}
              />
            </View>
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Middle Name</Text>
            <TextInput
              style={styles.input}
              value={profileData.middleName}
              onChangeText={(text) => updateField('middleName', text)}
              placeholder="Optional"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Email Address</Text>
            <TextInput
              style={styles.input}
              value={profileData.email}
              onChangeText={(text) => updateField('email', text)}
              keyboardType="email-address"
              autoCapitalize="none"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Phone Number</Text>
            <TextInput
              style={styles.input}
              value={profileData.phoneNumber}
              onChangeText={(text) => updateField('phoneNumber', text)}
              keyboardType="phone-pad"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Date of Birth</Text>
            <TextInput
              style={styles.input}
              value={profileData.dateOfBirth}
              onChangeText={(text) => updateField('dateOfBirth', text)}
              placeholder="YYYY-MM-DD"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Gender</Text>
            <TextInput
              style={styles.input}
              value={profileData.gender}
              onChangeText={(text) => updateField('gender', text)}
            />
          </View>
        </View>

        {/* Address Information */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Address Information</Text>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Address</Text>
            <TextInput
              style={[styles.input, styles.multilineInput]}
              value={profileData.address}
              onChangeText={(text) => updateField('address', text)}
              multiline
            />
          </View>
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
  centeredState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F3F9F9',
    paddingHorizontal: 32,
  },
  stateTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#5A7378',
    fontFamily: Fonts.system,
    marginBottom: 8,
    textAlign: 'center',
  },
  stateText: {
    fontSize: 14,
    color: '#5A7378',
    fontFamily: Fonts.system,
    textAlign: 'center',
    lineHeight: 20,
    marginTop: 12,
  },
  header: {
    backgroundColor: '#ffffff',
    paddingTop: 60,
    paddingBottom: 16,
    paddingHorizontal: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#D6E6E8',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#12343B',
    fontFamily: Fonts.system,
  },
  saveButton: {
    backgroundColor: '#16A085',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
  },
  saveButtonText: {
    fontSize: 16,
    color: '#ffffff',
    fontWeight: '600',
  },
  content: {
    flex: 1,
    padding: 20,
  },
  section: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 20,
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
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#12343B',
    fontFamily: Fonts.system,
    marginBottom: 16,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  inputGroup: {
    flex: 1,
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#12343B',
    fontFamily: Fonts.system,
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#F3F9F9',
    borderWidth: 1,
    borderColor: '#D6E6E8',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    fontFamily: Fonts.system,
    color: '#12343B',
  },
  multilineInput: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
});
