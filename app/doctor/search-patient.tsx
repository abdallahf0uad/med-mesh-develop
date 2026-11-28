import { useRouter } from 'expo-router';
import React, { useState, useEffect } from 'react';
import { FlatList, StyleSheet, Text, TextInput, TouchableOpacity, View, ScrollView, ActivityIndicator } from 'react-native';
import { useDatabase } from '../../src/hooks/useDatabase';
import { PatientDocument } from '../../src/database/types/pouchdb';
import { formatFullName } from '../../src/utils/nameUtils';

export default function SearchPatient() {
  const router = useRouter();
  const { repositories } = useDatabase();
  const [searchQuery, setSearchQuery] = useState('');
  const [allPatients, setAllPatients] = useState<PatientDocument[]>([]);
  const [filteredPatients, setFilteredPatients] = useState<PatientDocument[]>([]);
  const [totalPatientCount, setTotalPatientCount] = useState<number>(0);
  const [isLoading, setIsLoading] = useState(true);

  // Load patients from database on component mount and when repositories become available
  useEffect(() => {
    loadPatients();
    loadPatientCount();
  }, [repositories]);

  const loadPatients = async () => {
    try {
      if (!repositories?.patient) {
        throw new Error('Patient repository not available');
      }
      const patients = (await repositories.patient.getAllPatients()) as unknown as PatientDocument[];
      setAllPatients(patients);
      setFilteredPatients(patients);
    } catch (error) {
      console.error('Error loading patients:', error);
      // Keep empty state if there's an error
    } finally {
      setIsLoading(false);
    }
  };

  const loadPatientCount = async () => {
    try {
      if (!repositories?.patient) {
        throw new Error('Patient repository not available');
      }
      const count = await repositories.patient.getPatientCount();
      setTotalPatientCount(count);
    } catch (error) {
      console.error('Error loading patient count:', error);
      // Set to 0 if there's an error
      setTotalPatientCount(0);
    }
  };

  const handleSearch = (query: string) => {
    setSearchQuery(query);

    if (!query.trim()) {
      setFilteredPatients(allPatients);
      return;
    }

    const filtered = allPatients.filter((patient) => {
      const fullName = formatFullName(patient).toLowerCase();
      const searchLower = query.toLowerCase();
      return fullName.includes(searchLower);
    });

    setFilteredPatients(filtered);
  };

  const handlePatientClick = (patient: PatientDocument) => {
    const fullName = formatFullName(patient);
    router.push(`/doctor/patient-details?id=${patient._id}&name=${encodeURIComponent(fullName)}`);
  };

  const handleBack = () => {
    router.back();
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerContent}>
          <Text style={styles.headerTitle}>Search Patient</Text>
          <Text style={styles.headerSubtitle}>
            Find and access patient medical records
          </Text>
        </View>
      </View>

      {/* Search Section */}
      <View style={styles.searchSection}>
        <View style={styles.searchCard}>
          <Text style={styles.searchLabel}>Patient Search</Text>
          <TextInput
            style={styles.searchInput}
            placeholder="Enter patient name..."
            value={searchQuery}
            onChangeText={handleSearch}
            autoCapitalize="words"
            autoCorrect={false}
          />
          <Text style={styles.resultCount}>
            {filteredPatients.length} of {totalPatientCount} patient{totalPatientCount !== 1 ? 's' : ''} found
          </Text>
        </View>
      </View>

      {/* Patient List */}
      <View style={styles.listContainer}>
        {isLoading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#3b82f6" />
            <Text style={styles.loadingText}>Loading patients...</Text>
          </View>
        ) : (
          <FlatList
            data={filteredPatients}
            keyExtractor={(item) => item._id}
            showsVerticalScrollIndicator={false}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={styles.patientCard}
                onPress={() => handlePatientClick(item)}
                activeOpacity={0.7}
              >
                <View style={styles.patientIndicator} />
                <View style={styles.patientContent}>
                  <Text style={styles.patientName}>{formatFullName(item)}</Text>
                  <Text style={styles.patientId}>Patient ID: {item._id}</Text>
                </View>
                <View style={styles.patientArrow}>
                  <Text style={styles.arrowText}>→</Text>
                </View>
              </TouchableOpacity>
            )}
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <Text style={styles.emptyText}>No patients found</Text>
                <Text style={styles.emptySubtext}>Try searching with a different name or add new patients</Text>
              </View>
            }
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  header: {
    backgroundColor: '#ffffff',
    paddingVertical: 32,
    paddingHorizontal: 24,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    shadowColor: '#000000',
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
    color: '#1e293b',
    fontFamily: 'Arial, sans-serif',
    marginBottom: 8,
  },
  headerSubtitle: {
    fontSize: 16,
    color: '#64748b',
    fontFamily: 'Arial, sans-serif',
    textAlign: 'center',
  },
  searchSection: {
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 10,
  },
  searchCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  searchLabel: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1e293b',
    fontFamily: 'Arial, sans-serif',
    marginBottom: 12,
  },
  searchInput: {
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
  resultCount: {
    fontSize: 14,
    color: '#64748b',
    fontFamily: 'Arial, sans-serif',
    marginTop: 12,
    textAlign: 'center',
  },
  listContainer: {
    flex: 1,
    paddingHorizontal: 24,
  },
  patientCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 20,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  patientIndicator: {
    width: 4,
    height: 40,
    borderRadius: 2,
    backgroundColor: '#3b82f6',
    marginRight: 16,
  },
  patientContent: {
    flex: 1,
  },
  patientName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1e293b',
    fontFamily: 'Arial, sans-serif',
    marginBottom: 4,
  },
  patientId: {
    fontSize: 14,
    color: '#64748b',
    fontFamily: 'Arial, sans-serif',
  },
  patientArrow: {
    width: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  arrowText: {
    fontSize: 16,
    color: '#64748b',
    fontWeight: 'bold',
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#64748b',
    fontFamily: 'Arial, sans-serif',
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#94a3b8',
    fontFamily: 'Arial, sans-serif',
    textAlign: 'center',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 40,
  },
  loadingText: {
    fontSize: 16,
    color: '#64748b',
    fontFamily: 'Arial, sans-serif',
    marginTop: 16,
    textAlign: 'center',
  },
});