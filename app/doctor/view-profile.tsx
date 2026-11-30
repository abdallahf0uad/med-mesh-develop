import { Fonts } from '../../constants/Fonts';
import { useRouter } from 'expo-router';
import React, { useState, useEffect } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { PouchUserRepository } from '../../src/database/repositories';
import { UserDocument } from '../../src/database/types/pouchdb';
import { useResponsive } from '../../src/utils/responsive';

export default function ViewProfile() {
  const router = useRouter();
  const [isEditing, setIsEditing] = useState(false);
  const { scale } = useResponsive();

  const handleBack = () => {
    router.back();
  };

  const initialProfileData = {
    personalInfo: {
      firstName: 'Dr. Sarah',
      middleName: '',
      lastName: 'Johnson',
      dateOfBirth: '15/03/1985',
      gender: 'Female',
      phoneNumber: '(555) 123-4567',
      email: 'sarah.johnson@hospital.com',
      address: '123 Medical Center Dr, Healthcare City, HC 12345'
    },
    professionalInfo: {
      licenseNumber: 'MD-98765',
      specialty: 'Cardiology',
      yearsOfExperience: '12',
      hospitalClinic: 'City General Hospital',
      medicalLicense: 'California',
      certifications: 'Board Certified in Cardiology, Advanced Cardiac Life Support (ACLS)',
      bio: 'Experienced cardiologist specializing in interventional cardiology and heart disease prevention.'
    }
  };

  const [profileData, setProfileData] = useState(initialProfileData);
  const [isLoading, setIsLoading] = useState(true);

  // Load doctor profile from database on component mount
  useEffect(() => {
    loadDoctorProfile();
  }, []);

  const loadDoctorProfile = async () => {
    try {
      const userRepo = new PouchUserRepository();
      const deviceUser = await userRepo.getDeviceUser();

      if (deviceUser && deviceUser.role === 'doctor') {
        // Update profile data with actual database values
        setProfileData(prev => ({
          ...prev,
          personalInfo: {
            ...prev.personalInfo,
            firstName: deviceUser.firstName,
            middleName: deviceUser.middleName || '',
            lastName: deviceUser.lastName,
          }
        }));
      }
    } catch (error) {
      console.error('Error loading doctor profile:', error);
      // Keep using default data if there's an error
    } finally {
      setIsLoading(false);
    }
  };

  const handleEdit = () => {
    setIsEditing(true);
  };

  const handleSave = async () => {
    try {
      const userRepo = new PouchUserRepository();
      const deviceUser = await userRepo.getDeviceUser();

      if (deviceUser && deviceUser.role === 'doctor') {
        await userRepo.createOrUpdateUser({
          firstName: profileData.personalInfo.firstName,
          middleName: profileData.personalInfo.middleName || undefined,
          lastName: profileData.personalInfo.lastName,
          role: 'doctor',
          deviceId: deviceUser.deviceId,
        });

        setIsEditing(false);
        Alert.alert('Success', 'Profile updated successfully!');
      } else {
        Alert.alert('Error', 'No doctor profile found to update');
      }
    } catch (error) {
      console.error('Error saving doctor profile:', error);
      Alert.alert('Error', 'Failed to update profile. Please try again.');
    }
  };

  const handleCancel = () => {
    setProfileData(initialProfileData);
    setIsEditing(false);
  };

  const updatePersonalInfo = (field: string, value: string) => {
    setProfileData(prev => ({
      ...prev,
      personalInfo: {
        ...prev.personalInfo,
        [field]: value
      }
    }));
  };

  const updateProfessionalInfo = (field: string, value: string) => {
    setProfileData(prev => ({
      ...prev,
      professionalInfo: {
        ...prev.professionalInfo,
        [field]: value
      }
    }));
  };

  return (
    <View style={styles.container}>
      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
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
            <Text style={styles.doctorName}>
              {profileData.personalInfo.firstName}
              {profileData.personalInfo.middleName ? ` ${profileData.personalInfo.middleName}` : ''}
              {profileData.personalInfo.lastName}
            </Text>
            <Text style={styles.doctorIdLabel}>License Number</Text>
            <Text style={styles.doctorId}>{profileData.professionalInfo.licenseNumber}</Text>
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
                <Text style={styles.infoValue}>{profileData.personalInfo.firstName}</Text>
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
                <Text style={styles.infoValue}>{profileData.personalInfo.middleName || 'Not specified'}</Text>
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
                <Text style={styles.infoValue}>{profileData.personalInfo.lastName}</Text>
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
                <Text style={styles.infoValue}>{profileData.personalInfo.dateOfBirth}</Text>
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
                <Text style={styles.infoValue}>{profileData.personalInfo.gender}</Text>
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
                <Text style={styles.infoValue}>{profileData.personalInfo.phoneNumber}</Text>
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
                <Text style={styles.infoValue}>{profileData.personalInfo.email}</Text>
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
                <Text style={styles.infoValue}>{profileData.personalInfo.address}</Text>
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
                <Text style={styles.infoValue}>{profileData.professionalInfo.specialty}</Text>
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
                <Text style={styles.infoValue}>{profileData.professionalInfo.yearsOfExperience} years</Text>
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
                <Text style={styles.infoValue}>{profileData.professionalInfo.hospitalClinic}</Text>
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
                <Text style={styles.infoValue}>{profileData.professionalInfo.medicalLicense}</Text>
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
                <Text style={styles.infoValue}>{profileData.professionalInfo.certifications}</Text>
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
                <Text style={styles.infoValue}>{profileData.professionalInfo.bio}</Text>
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