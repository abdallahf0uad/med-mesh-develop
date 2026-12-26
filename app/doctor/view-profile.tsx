import { Fonts } from '../../constants/Fonts';
import React, { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { PouchUserRepository } from '../../src/database/repositories';
import { User } from '../../src/database/types';
import { formatDate, parseDateOfBirth, toIsoDateString } from '../../src/utils/dates';
import { BackButton } from '../../components/BackButton';

interface ProfileFormData {
  personalInfo: {
    firstName: string;
    middleName: string;
    lastName: string;
    dateOfBirth: string;
    gender: string;
    phoneNumber: string;
    email: string;
    address: string;
  };
  professionalInfo: {
    licenseNumber: string;
    specialty: string;
    yearsOfExperience: string;
    hospitalClinic: string;
    medicalLicense: string;
    certifications: string;
    bio: string;
  };
}

const EMPTY_PROFILE: ProfileFormData = {
  personalInfo: {
    firstName: '',
    middleName: '',
    lastName: '',
    dateOfBirth: '',
    gender: '',
    phoneNumber: '',
    email: '',
    address: '',
  },
  professionalInfo: {
    licenseNumber: '',
    specialty: '',
    yearsOfExperience: '',
    hospitalClinic: '',
    medicalLicense: '',
    certifications: '',
    bio: '',
  },
};

const toFormData = (user: User): ProfileFormData => ({
  personalInfo: {
    firstName: user.firstName || '',
    middleName: user.middleName || '',
    lastName: user.lastName || '',
    dateOfBirth: user.dateOfBirth || '',
    gender: user.gender || '',
    phoneNumber: user.phoneNumber || '',
    email: user.email || '',
    address: user.address || '',
  },
  professionalInfo: {
    licenseNumber: user.licenseNumber || '',
    specialty: user.specialty || '',
    yearsOfExperience: user.yearsOfExperience || '',
    hospitalClinic: user.hospitalClinic || '',
    medicalLicense: user.medicalLicense || '',
    certifications: user.certifications || '',
    bio: user.bio || '',
  },
});

const orNotSpecified = (value: string) => value.trim() || 'Not specified';

export default function ViewProfile() {
  const [isEditing, setIsEditing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [deviceUser, setDeviceUser] = useState<User | null>(null);
  const [profileData, setProfileData] = useState<ProfileFormData>(EMPTY_PROFILE);

  useEffect(() => {
    loadDoctorProfile();
  }, []);

  const loadDoctorProfile = async () => {
    try {
      const userRepo = new PouchUserRepository();
      const loadedUser = await userRepo.getDeviceUser();
      setDeviceUser(loadedUser);
      if (loadedUser && loadedUser.role === 'doctor') {
        setProfileData(toFormData(loadedUser));
      }
    } catch {
      Alert.alert('Error', 'Could not load your profile.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleEdit = () => {
    setIsEditing(true);
  };

  const handleSave = async () => {
    if (!deviceUser || deviceUser.role !== 'doctor') {
      Alert.alert('Error', 'No doctor profile found to update.');
      return;
    }

    const firstName = profileData.personalInfo.firstName.trim();
    const lastName = profileData.personalInfo.lastName.trim();
    if (!firstName || !lastName) {
      Alert.alert('Error', 'First name and last name are required.');
      return;
    }

    const dateOfBirthRaw = profileData.personalInfo.dateOfBirth.trim();
    const parsedDateOfBirth = dateOfBirthRaw ? parseDateOfBirth(dateOfBirthRaw) : null;
    if (dateOfBirthRaw && !parsedDateOfBirth) {
      Alert.alert('Invalid Information', 'Enter a valid date of birth as YYYY-MM-DD or DD/MM/YYYY.');
      return;
    }

    try {
      const userRepo = new PouchUserRepository();
      const saved = await userRepo.createOrUpdateUser({
        firstName,
        middleName: profileData.personalInfo.middleName.trim() || undefined,
        lastName,
        role: 'doctor',
        deviceId: deviceUser.deviceId,
        dateOfBirth: parsedDateOfBirth ? toIsoDateString(parsedDateOfBirth) : undefined,
        gender: profileData.personalInfo.gender.trim() || undefined,
        phoneNumber: profileData.personalInfo.phoneNumber.trim() || undefined,
        email: profileData.personalInfo.email.trim() || undefined,
        address: profileData.personalInfo.address.trim() || undefined,
        licenseNumber: profileData.professionalInfo.licenseNumber.trim() || undefined,
        specialty: profileData.professionalInfo.specialty.trim() || undefined,
        yearsOfExperience: profileData.professionalInfo.yearsOfExperience.trim() || undefined,
        hospitalClinic: profileData.professionalInfo.hospitalClinic.trim() || undefined,
        medicalLicense: profileData.professionalInfo.medicalLicense.trim() || undefined,
        certifications: profileData.professionalInfo.certifications.trim() || undefined,
        bio: profileData.professionalInfo.bio.trim() || undefined,
      });

      setDeviceUser(saved);
      setProfileData(toFormData(saved));
      setIsEditing(false);
      Alert.alert('Success', 'Profile updated successfully!');
    } catch {
      Alert.alert('Error', 'Failed to update profile. Please try again.');
    }
  };

  const handleCancel = () => {
    if (deviceUser && deviceUser.role === 'doctor') {
      setProfileData(toFormData(deviceUser));
    }
    setIsEditing(false);
  };

  const updatePersonalInfo = (field: keyof ProfileFormData['personalInfo'], value: string) => {
    setProfileData(prev => ({
      ...prev,
      personalInfo: {
        ...prev.personalInfo,
        [field]: value,
      },
    }));
  };

  const updateProfessionalInfo = (
    field: keyof ProfileFormData['professionalInfo'],
    value: string
  ) => {
    setProfileData(prev => ({
      ...prev,
      professionalInfo: {
        ...prev.professionalInfo,
        [field]: value,
      },
    }));
  };

  if (isLoading) {
    return (
      <View style={styles.centeredState}>
        <Text style={styles.stateText}>Loading profile...</Text>
      </View>
    );
  }

  if (!deviceUser || deviceUser.role !== 'doctor') {
    return (
      <View style={styles.centeredState}>
        <Text style={styles.stateTitle}>No doctor profile found</Text>
        <Text style={styles.stateText}>
          Complete the doctor setup to create your profile on this device.
        </Text>
      </View>
    );
  }

  const displayName = [profileData.personalInfo.firstName, profileData.personalInfo.middleName, profileData.personalInfo.lastName]
    .filter(part => part.trim())
    .join(' ');

  return (
    <View style={styles.container}>
      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <BackButton floating />
          <View style={styles.headerContent}>
            <Text style={styles.headerTitle}>My Profile</Text>
            <Text style={styles.headerSubtitle}>
              View and manage your professional profile
            </Text>
          </View>
          <View style={styles.headerButtons}>
            {!isEditing ? (
              <TouchableOpacity style={styles.editButton} onPress={handleEdit}>
                <Text style={styles.editButtonText}>Edit Profile</Text>
              </TouchableOpacity>
            ) : (
              <View style={styles.editActions}>
                <TouchableOpacity style={styles.cancelButton} onPress={handleCancel}>
                  <Text style={styles.cancelButtonText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.saveButton} onPress={handleSave}>
                  <Text style={styles.saveButtonText}>Save Changes</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>

        {/* Doctor Info Section */}
        <View style={styles.doctorInfoSection}>
          <View style={styles.doctorInfoCard}>
            <Text style={styles.doctorNameLabel}>Doctor Name</Text>
            <Text style={styles.doctorName}>{displayName || 'Not specified'}</Text>
            <Text style={styles.doctorIdLabel}>License Number</Text>
            <Text style={styles.doctorId}>
              {orNotSpecified(profileData.professionalInfo.licenseNumber)}
            </Text>
          </View>
        </View>

        {/* Personal Information */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Personal Information</Text>
          <View style={styles.infoGrid}>
            <View style={styles.infoItem}>
              <Text style={styles.infoLabel}>First Name</Text>
              {isEditing ? (
                <TextInput
                  style={styles.infoInput}
                  value={profileData.personalInfo.firstName}
                  onChangeText={(value) => updatePersonalInfo('firstName', value)}
                />
              ) : (
                <Text style={styles.infoValue}>
                  {orNotSpecified(profileData.personalInfo.firstName)}
                </Text>
              )}
            </View>
            <View style={styles.infoItem}>
              <Text style={styles.infoLabel}>Middle Name</Text>
              {isEditing ? (
                <TextInput
                  style={styles.infoInput}
                  value={profileData.personalInfo.middleName}
                  onChangeText={(value) => updatePersonalInfo('middleName', value)}
                  placeholder="Optional"
                />
              ) : (
                <Text style={styles.infoValue}>
                  {orNotSpecified(profileData.personalInfo.middleName)}
                </Text>
              )}
            </View>
            <View style={styles.infoItem}>
              <Text style={styles.infoLabel}>Last Name</Text>
              {isEditing ? (
                <TextInput
                  style={styles.infoInput}
                  value={profileData.personalInfo.lastName}
                  onChangeText={(value) => updatePersonalInfo('lastName', value)}
                />
              ) : (
                <Text style={styles.infoValue}>
                  {orNotSpecified(profileData.personalInfo.lastName)}
                </Text>
              )}
            </View>
            <View style={styles.infoItem}>
              <Text style={styles.infoLabel}>Date of Birth</Text>
              {isEditing ? (
                <TextInput
                  style={styles.infoInput}
                  value={profileData.personalInfo.dateOfBirth}
                  onChangeText={(value) => updatePersonalInfo('dateOfBirth', value)}
                />
              ) : (
                <Text style={styles.infoValue}>
                  {orNotSpecified(formatDate(profileData.personalInfo.dateOfBirth))}
                </Text>
              )}
            </View>
            <View style={styles.infoItem}>
              <Text style={styles.infoLabel}>Gender</Text>
              {isEditing ? (
                <TextInput
                  style={styles.infoInput}
                  value={profileData.personalInfo.gender}
                  onChangeText={(value) => updatePersonalInfo('gender', value)}
                />
              ) : (
                <Text style={styles.infoValue}>
                  {orNotSpecified(profileData.personalInfo.gender)}
                </Text>
              )}
            </View>
            <View style={styles.infoItem}>
              <Text style={styles.infoLabel}>Phone Number</Text>
              {isEditing ? (
                <TextInput
                  style={styles.infoInput}
                  value={profileData.personalInfo.phoneNumber}
                  onChangeText={(value) => updatePersonalInfo('phoneNumber', value)}
                  keyboardType="phone-pad"
                />
              ) : (
                <Text style={styles.infoValue}>
                  {orNotSpecified(profileData.personalInfo.phoneNumber)}
                </Text>
              )}
            </View>
            <View style={styles.infoItem}>
              <Text style={styles.infoLabel}>Email Address</Text>
              {isEditing ? (
                <TextInput
                  style={styles.infoInput}
                  value={profileData.personalInfo.email}
                  onChangeText={(value) => updatePersonalInfo('email', value)}
                  keyboardType="email-address"
                />
              ) : (
                <Text style={styles.infoValue}>
                  {orNotSpecified(profileData.personalInfo.email)}
                </Text>
              )}
            </View>
            <View style={styles.infoItem}>
              <Text style={styles.infoLabel}>Address</Text>
              {isEditing ? (
                <TextInput
                  style={[styles.infoInput, styles.multilineInput]}
                  value={profileData.personalInfo.address}
                  onChangeText={(value) => updatePersonalInfo('address', value)}
                  multiline
                />
              ) : (
                <Text style={styles.infoValue}>
                  {orNotSpecified(profileData.personalInfo.address)}
                </Text>
              )}
            </View>
          </View>
        </View>

        {/* Professional Information */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Professional Information</Text>
          <View style={styles.infoGrid}>
            <View style={styles.infoItem}>
              <Text style={styles.infoLabel}>Specialty</Text>
              {isEditing ? (
                <TextInput
                  style={styles.infoInput}
                  value={profileData.professionalInfo.specialty}
                  onChangeText={(value) => updateProfessionalInfo('specialty', value)}
                />
              ) : (
                <Text style={styles.infoValue}>
                  {orNotSpecified(profileData.professionalInfo.specialty)}
                </Text>
              )}
            </View>
            <View style={styles.infoItem}>
              <Text style={styles.infoLabel}>Years of Experience</Text>
              {isEditing ? (
                <TextInput
                  style={styles.infoInput}
                  value={profileData.professionalInfo.yearsOfExperience}
                  onChangeText={(value) => updateProfessionalInfo('yearsOfExperience', value)}
                  keyboardType="numeric"
                />
              ) : (
                <Text style={styles.infoValue}>
                  {profileData.professionalInfo.yearsOfExperience.trim()
                    ? `${profileData.professionalInfo.yearsOfExperience} years`
                    : 'Not specified'}
                </Text>
              )}
            </View>
            <View style={styles.infoItem}>
              <Text style={styles.infoLabel}>Hospital/Clinic</Text>
              {isEditing ? (
                <TextInput
                  style={styles.infoInput}
                  value={profileData.professionalInfo.hospitalClinic}
                  onChangeText={(value) => updateProfessionalInfo('hospitalClinic', value)}
                />
              ) : (
                <Text style={styles.infoValue}>
                  {orNotSpecified(profileData.professionalInfo.hospitalClinic)}
                </Text>
              )}
            </View>
            <View style={styles.infoItem}>
              <Text style={styles.infoLabel}>Medical License State</Text>
              {isEditing ? (
                <TextInput
                  style={styles.infoInput}
                  value={profileData.professionalInfo.medicalLicense}
                  onChangeText={(value) => updateProfessionalInfo('medicalLicense', value)}
                />
              ) : (
                <Text style={styles.infoValue}>
                  {orNotSpecified(profileData.professionalInfo.medicalLicense)}
                </Text>
              )}
            </View>
            <View style={styles.infoItem}>
              <Text style={styles.infoLabel}>Certifications</Text>
              {isEditing ? (
                <TextInput
                  style={[styles.infoInput, styles.multilineInput]}
                  value={profileData.professionalInfo.certifications}
                  onChangeText={(value) => updateProfessionalInfo('certifications', value)}
                  multiline
                />
              ) : (
                <Text style={styles.infoValue}>
                  {orNotSpecified(profileData.professionalInfo.certifications)}
                </Text>
              )}
            </View>
            <View style={styles.infoItem}>
              <Text style={styles.infoLabel}>Professional Bio</Text>
              {isEditing ? (
                <TextInput
                  style={[styles.infoInput, styles.multilineInput]}
                  value={profileData.professionalInfo.bio}
                  onChangeText={(value) => updateProfessionalInfo('bio', value)}
                  multiline
                />
              ) : (
                <Text style={styles.infoValue}>
                  {orNotSpecified(profileData.professionalInfo.bio)}
                </Text>
              )}
            </View>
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
  scrollView: {
    flex: 1,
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
    fontSize: 20,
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
  infoGrid: {
    gap: 16,
  },
  infoItem: {
    marginBottom: 16,
  },
  infoLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#12343B',
    fontFamily: Fonts.system,
    marginBottom: 4,
  },
  infoValue: {
    fontSize: 16,
    color: '#12343B',
    fontFamily: Fonts.system,
    lineHeight: 22,
  },
  infoInput: {
    fontSize: 16,
    color: '#12343B',
    fontFamily: Fonts.system,
    borderWidth: 1,
    borderColor: '#D6E6E8',
    borderRadius: 8,
    padding: 12,
    backgroundColor: '#ffffff',
  },
  multilineInput: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  headerButtons: {
    marginTop: 16,
    alignItems: 'center',
  },
  editButton: {
    backgroundColor: '#0F8B8D',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
  },
  editButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
    fontFamily: Fonts.system,
  },
  editActions: {
    flexDirection: 'row',
    gap: 12,
  },
  cancelButton: {
    backgroundColor: '#D64545',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
  },
  cancelButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
    fontFamily: Fonts.system,
  },
  saveButton: {
    backgroundColor: '#16A085',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
  },
  saveButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
    fontFamily: Fonts.system,
  },
});
