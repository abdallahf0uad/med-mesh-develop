import { Fonts } from '../../constants/Fonts';
import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View, ScrollView, TextInput, Alert } from 'react-native';
import { useRouter } from 'expo-router';

export default function AddMedicalRecordScreen() {
  const router = useRouter();
  const [recordData, setRecordData] = useState({
    title: '',
    category: '',
    details: '',
    vitalSigns: {
      bloodPressure: '',
      heartRate: '',
      temperature: '',
      weight: '',
    },
    notes: '',
  });

  const handleSave = () => {
    if (!recordData.title.trim()) {
      Alert.alert('Error', 'Please enter a record title');
      return;
    }
    
    // Here you would typically save to your database
    Alert.alert(
      'Success', 
      'Medical record added successfully!',
      [
        {
          text: 'OK',
          onPress: () => router.back(),
        },
      ]
    );
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Add Medical Record</Text>
        <TouchableOpacity 
          style={styles.saveButton}
          onPress={handleSave}
        >
          <Text style={styles.saveButtonText}>Save</Text>
        </TouchableOpacity>
      </View>

      {/* Form Content */}
      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Basic Information */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Basic Information</Text>
          
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Record Title *</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., Annual Checkup, Blood Test Results"
              value={recordData.title}
              onChangeText={(text) => setRecordData({...recordData, title: text})}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Category</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., Vital Signs, Lab Results, Imaging"
              value={recordData.category}
              onChangeText={(text) => setRecordData({...recordData, category: text})}
            />
          </View>
        </View>

        {/* Vital Signs */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Vital Signs</Text>
          
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Blood Pressure</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., 120/80 mmHg"
              value={recordData.vitalSigns.bloodPressure}
              onChangeText={(text) => setRecordData({
                ...recordData, 
                vitalSigns: {...recordData.vitalSigns, bloodPressure: text}
              })}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Heart Rate</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., 72 bpm"
              value={recordData.vitalSigns.heartRate}
              onChangeText={(text) => setRecordData({
                ...recordData, 
                vitalSigns: {...recordData.vitalSigns, heartRate: text}
              })}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Temperature</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., 98.6°F"
              value={recordData.vitalSigns.temperature}
              onChangeText={(text) => setRecordData({
                ...recordData, 
                vitalSigns: {...recordData.vitalSigns, temperature: text}
              })}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Weight</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., 150 lbs"
              value={recordData.vitalSigns.weight}
              onChangeText={(text) => setRecordData({
                ...recordData, 
                vitalSigns: {...recordData.vitalSigns, weight: text}
              })}
            />
          </View>
        </View>

        {/* Details and Notes */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Details & Notes</Text>
          
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Medical Details</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Enter detailed medical information, findings, test results, etc."
              value={recordData.details}
              onChangeText={(text) => setRecordData({...recordData, details: text})}
              multiline
              numberOfLines={6}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Additional Notes</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Any additional notes or observations"
              value={recordData.notes}
              onChangeText={(text) => setRecordData({...recordData, notes: text})}
              multiline
              numberOfLines={4}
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
  backButton: {
    backgroundColor: '#0F8B8D',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    shadowColor: '#0F8B8D',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 4,
  },
  backButtonText: {
    fontSize: 16,
    color: '#ffffff',
    fontWeight: '600',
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
    shadowColor: '#16A085',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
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
  inputGroup: {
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
  textArea: {
    height: 120,
    textAlignVertical: 'top',
  },
});
