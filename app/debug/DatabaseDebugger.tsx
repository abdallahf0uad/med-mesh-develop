import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TextInput, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { useDatabase } from '../../src/hooks/useDatabase';
import { DatabaseService } from '../../src/database/services/PouchDatabaseService';

export default function DatabaseDebugger() {
  const { repositories, isInitialized, currentUser } = useDatabase();
  const [patients, setPatients] = useState<any[]>([]);
  const [allDocs, setAllDocs] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [debugInfo, setDebugInfo] = useState<string>('');

  useEffect(() => {
    if (isInitialized && repositories?.patient) {
      loadAllData();
      setIsLoading(false);
    }
  }, [isInitialized, repositories]);

  const loadAllData = async () => {
    if (!repositories?.patient) return;

    try {
      // Get all patients using the patient repository
      const patientList = await repositories.patient.getAllPatients();
      setPatients(patientList);

      // For now, set allDocs to same as patients since we don't have a general document repository
      // In the future, we could add a method to get all document types if needed
      setAllDocs(patientList);

      setDebugInfo(`Found ${patientList.length} patients, ${patientList.length} total documents`);
    } catch (error) {
      console.error('Failed to load data:', error);
      setDebugInfo(`Error loading data: ${error}`);
    }
  };

  const searchForMaria = () => {
    if (!patients.length) return;

    const mariaResults = patients.filter(patient => {
      const fullName = `${patient.firstName} ${patient.middleName ? patient.middleName + ' ' : ''}${patient.lastName}`.toLowerCase();
      return fullName.includes('maria') || fullName.includes('rodriguez') ||
             patient.firstName.toLowerCase().includes('maria') ||
             patient.lastName.toLowerCase().includes('rodriguez');
    });

    Alert.alert(
      'Maria Rodriguez Search Results',
      `Found ${mariaResults.length} matching patients:\n\n${mariaResults.map(p =>
        `- ID: ${p._id}\n  Name: ${p.firstName} ${p.middleName || ''} ${p.lastName}\n  Created: ${new Date(p.createdAt).toLocaleString()}`
      ).join('\n\n')}`
    );
  };

  const showPatientDetails = (patient: any) => {
    Alert.alert(
      'Patient Details',
      `ID: ${patient._id}\nName: ${patient.firstName} ${patient.middleName || ''} ${patient.lastName}\nType: ${patient.type}\nCreated: ${new Date(patient.createdAt).toLocaleString()}\nUpdated: ${new Date(patient.updatedAt).toLocaleString()}\nRecord Count: ${patient.recordCount || 0}\nIdentifiers: ${JSON.stringify(patient.patientIdentifiers || [])}`
    );
  };

  const clearDatabase = async () => {
    Alert.alert(
      'Clear Database',
      'Database clearing is not available through repositories. Use localStorage.clear() and refresh instead.',
      [{ text: 'OK', style: 'default' }]
    );
  };

  const filteredPatients = patients.filter(patient => {
    if (!searchQuery.trim()) return true;
    const query = searchQuery.toLowerCase();
    const fullName = `${patient.firstName} ${patient.middleName ? patient.middleName + ' ' : ''}${patient.lastName}`.toLowerCase();
    return fullName.includes(query) ||
           patient.firstName.toLowerCase().includes(query) ||
           patient.lastName.toLowerCase().includes(query) ||
           patient._id.toLowerCase().includes(query);
  });

  if (isLoading) {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>Database Debugger</Text>
        <Text style={styles.loadingText}>Initializing database...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>PouchDB Database Debugger</Text>

      <View style={styles.infoSection}>
        <Text style={styles.infoText}>{debugInfo}</Text>
      </View>

      <View style={styles.buttonSection}>
        <TouchableOpacity style={styles.button} onPress={searchForMaria}>
          <Text style={styles.buttonText}>Search for Maria Rodriguez</Text>
        </TouchableOpacity>

        <TouchableOpacity style={[styles.button, styles.refreshButton]} onPress={loadAllData}>
          <Text style={styles.buttonText}>Refresh Data</Text>
        </TouchableOpacity>

        <TouchableOpacity style={[styles.button, styles.dangerButton]} onPress={clearDatabase}>
          <Text style={styles.buttonText}>Clear Database</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.searchSection}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search patients..."
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>

      <ScrollView style={styles.listSection}>
        <Text style={styles.sectionTitle}>Patients ({filteredPatients.length})</Text>
        {filteredPatients.map((patient) => (
          <TouchableOpacity
            key={patient._id}
            style={styles.patientCard}
            onPress={() => showPatientDetails(patient)}
          >
            <Text style={styles.patientName}>
              {patient.firstName} {patient.middleName || ''} {patient.lastName}
            </Text>
            <Text style={styles.patientId}>ID: {patient._id}</Text>
            <Text style={styles.patientDate}>
              Created: {new Date(patient.createdAt).toLocaleString()}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    backgroundColor: '#E6F5F5',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 20,
    textAlign: 'center',
  },
  loadingText: {
    fontSize: 16,
    textAlign: 'center',
    color: '#5A7378',
  },
  infoSection: {
    backgroundColor: '#E6F5F5',
    padding: 15,
    borderRadius: 8,
    marginBottom: 20,
  },
  infoText: {
    fontSize: 14,
    color: '#0F8B8D',
  },
  buttonSection: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  button: {
    backgroundColor: '#0F8B8D',
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 5,
    marginBottom: 10,
    minWidth: 150,
  },
  refreshButton: {
    backgroundColor: '#16A085',
  },
  dangerButton: {
    backgroundColor: '#D64545',
  },
  buttonText: {
    color: 'white',
    fontWeight: 'bold',
    textAlign: 'center',
    fontSize: 12,
  },
  searchSection: {
    marginBottom: 20,
  },
  searchInput: {
    backgroundColor: 'white',
    padding: 15,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#D6E6E8',
  },
  listSection: {
    flex: 1,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 10,
  },
  patientCard: {
    backgroundColor: 'white',
    padding: 15,
    borderRadius: 8,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#D6E6E8',
  },
  patientName: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 5,
  },
  patientId: {
    fontSize: 12,
    color: '#5A7378',
    marginBottom: 3,
  },
  patientDate: {
    fontSize: 12,
    color: '#5A7378',
  },
});