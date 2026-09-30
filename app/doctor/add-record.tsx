import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View, ScrollView, TextInput, Modal, Alert } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { PouchMedicalRecordRepository, PouchUserRepository } from '../../src/database/repositories';

export default function AddRecordScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ patientId: string; patientName: string }>();
  const patientId = params.patientId;
  const patientName = params.patientName || 'Unknown Patient';

  const [activeTab, setActiveTab] = useState('General Notes');
  const [recordTitle, setRecordTitle] = useState('');
  const [recordDetails, setRecordDetails] = useState('');
  const [showModal, setShowModal] = useState(true);
  const [isLoading, setIsLoading] = useState(false);

  const tabs = ['General Notes', 'Physical Examination', 'Laboratory'];

  const handleClose = () => {
    setShowModal(false);
    router.back();
  };

  const handleCancel = () => {
    setRecordTitle('');
    setRecordDetails('');
    handleClose();
  };

  const handleSave = async () => {
    if (!recordTitle.trim() || !recordDetails.trim()) {
      alert('Please fill in both title and details');
      return;
    }

    if (!patientId) {
      Alert.alert('Error', 'Patient ID is missing');
      return;
    }

    console.log('[ADD-RECORD DEBUG] patientId:', patientId);
    console.log('[ADD-RECORD DEBUG] patientId type:', typeof patientId);
    console.log('[ADD-RECORD DEBUG] patientName:', patientName);

    setIsLoading(true);
    try {
      const recordRepo = new PouchMedicalRecordRepository();
      const userRepo = new PouchUserRepository();

      // Get current doctor user
      const doctorUser = await userRepo.getDeviceUser();

      if (!doctorUser || doctorUser.role !== 'doctor') {
        Alert.alert('Error', 'Doctor profile not found. Please complete your profile first.');
        return;
      }

      const doctorName = `${doctorUser.firstName} ${doctorUser.middleName ? doctorUser.middleName + ' ' : ''}${doctorUser.lastName}`.trim();

      const recordData = {
        patientId: patientId,
        patientName: patientName,
        content: {
          type: activeTab.toLowerCase().replace(' ', '_'),
          title: recordTitle.trim(),
          description: recordDetails.trim(),
        },
        author: {
          type: 'doctor',
          id: doctorUser.id,
          name: doctorName,
        },
        isEncrypted: false,
        isCompressed: false,
      };

      console.log('[ADD-RECORD DEBUG] About to save record with data:', JSON.stringify(recordData, null, 2));

      // Create the medical record
      await recordRepo.createRecord(recordData);

      Alert.alert('Success', 'Medical record saved successfully', [
        { text: 'OK', onPress: () => {
          setRecordTitle('');
          setRecordDetails('');
          handleClose();
        }}
      ]);
    } catch (error) {
      console.error('Error saving record:', error);
      Alert.alert('Error', 'Failed to save record. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const renderTabContent = () => {
    switch (activeTab) {
      case 'General Notes':
        return (
          <View style={styles.tabContent}>
            <Text style={styles.fieldLabel}>Record Title</Text>
            <TextInput
              style={styles.titleInput}
              placeholder="Enter record title..."
              value={recordTitle}
              onChangeText={setRecordTitle}
              placeholderTextColor="#94a3b8"
            />
            
            <Text style={styles.fieldLabel}>Enter record details...</Text>
            <TextInput
              style={styles.detailsInput}
              placeholder="Enter record details..."
              value={recordDetails}
              onChangeText={setRecordDetails}
              multiline
              numberOfLines={8}
              textAlignVertical="top"
              placeholderTextColor="#94a3b8"
            />
          </View>
        );
      
      case 'Physical Examination':
        return (
          <View style={styles.tabContent}>
            <Text style={styles.fieldLabel}>Examination Title</Text>
            <TextInput
              style={styles.titleInput}
              placeholder="Enter examination title..."
              value={recordTitle}
              onChangeText={setRecordTitle}
              placeholderTextColor="#94a3b8"
            />
            
            <Text style={styles.fieldLabel}>Examination findings...</Text>
            <TextInput
              style={styles.detailsInput}
              placeholder="Enter examination findings, vital signs, physical observations..."
              value={recordDetails}
              onChangeText={setRecordDetails}
              multiline
              numberOfLines={8}
              textAlignVertical="top"
              placeholderTextColor="#94a3b8"
            />
          </View>
        );
      
      case 'Laboratory':
        return (
          <View style={styles.tabContent}>
            <Text style={styles.fieldLabel}>Lab Test Title</Text>
            <TextInput
              style={styles.titleInput}
              placeholder="Enter lab test title..."
              value={recordTitle}
              onChangeText={setRecordTitle}
              placeholderTextColor="#94a3b8"
            />
            
            <Text style={styles.fieldLabel}>Lab results and analysis...</Text>
            <TextInput
              style={styles.detailsInput}
              placeholder="Enter lab results, values, interpretations..."
              value={recordDetails}
              onChangeText={setRecordDetails}
              multiline
              numberOfLines={8}
              textAlignVertical="top"
              placeholderTextColor="#94a3b8"
            />
          </View>
        );
      
      default:
        return null;
    }
  };

  return (
    <Modal
      visible={showModal}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={handleClose}
    >
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Add New Medical Record</Text>
          <TouchableOpacity style={styles.closeButton} onPress={handleClose}>
            <Text style={styles.closeButtonText}>×</Text>
          </TouchableOpacity>
        </View>

        {/* Tabs */}
        <View style={styles.tabsContainer}>
          {tabs.map((tab) => (
            <TouchableOpacity
              key={tab}
              style={[
                styles.tabButton,
                activeTab === tab && styles.activeTabButton
              ]}
              onPress={() => setActiveTab(tab)}
              activeOpacity={0.7}
            >
              <Text style={[
                styles.tabText,
                activeTab === tab && styles.activeTabText
              ]}>
                {tab}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Content */}
        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          {renderTabContent()}
        </ScrollView>

        {/* Action Buttons */}
        <View style={styles.actionButtons}>
          <TouchableOpacity
            style={styles.cancelButton}
            onPress={handleCancel}
            disabled={isLoading}
          >
            <Text style={styles.cancelButtonText}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.saveButton, isLoading && styles.disabledButton]}
            onPress={handleSave}
            disabled={isLoading}
          >
            <Text style={styles.saveButtonText}>{isLoading ? 'Saving...' : 'Save Record'}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  header: {
    backgroundColor: '#3b82f6',
    paddingTop: 60,
    paddingBottom: 20,
    paddingHorizontal: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#ffffff',
    fontFamily: 'Arial, sans-serif',
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeButtonText: {
    fontSize: 24,
    color: '#ffffff',
    fontWeight: 'bold',
    fontFamily: 'Arial, sans-serif',
  },
  tabsContainer: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    paddingHorizontal: 20,
    paddingVertical: 16,
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  tabButton: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#000000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  activeTabButton: {
    backgroundColor: '#3b82f6',
    borderColor: '#3b82f6',
    shadowColor: '#3b82f6',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  tabText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748b',
    fontFamily: 'Arial, sans-serif',
    textAlign: 'center',
  },
  activeTabText: {
    color: '#ffffff',
  },
  content: {
    flex: 1,
    padding: 20,
  },
  tabContent: {
    flex: 1,
  },
  fieldLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
    fontFamily: 'Arial, sans-serif',
    marginBottom: 8,
  },
  titleInput: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    fontFamily: 'Arial, sans-serif',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 20,
    shadowColor: '#000000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  detailsInput: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    fontFamily: 'Arial, sans-serif',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    minHeight: 200,
    shadowColor: '#000000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  actionButtons: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 20,
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    gap: 12,
  },
  cancelButton: {
    flex: 1,
    backgroundColor: '#6b7280',
    paddingVertical: 16,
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
    fontSize: 16,
    fontWeight: '600',
    fontFamily: 'Arial, sans-serif',
  },
  saveButton: {
    flex: 1,
    backgroundColor: '#3b82f6',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: '#3b82f6',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  saveButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
    fontFamily: 'Arial, sans-serif',
  },
  disabledButton: {
    backgroundColor: '#94a3b8',
    opacity: 0.7,
  },
});
