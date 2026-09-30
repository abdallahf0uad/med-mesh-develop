import { useRouter } from 'expo-router';
import React, { useState, useEffect } from 'react';
import { FlatList, StyleSheet, Text, TouchableOpacity, View, ActivityIndicator } from 'react-native';
import { PouchMedicalRecordRepository, PouchUserRepository } from '../../src/database/repositories';
import { MedicalRecordDocument, UserDocument } from '../../src/database/types/pouchdb';

export default function MedicalRecordsScreen() {
  const router = useRouter();
  const [searchText, setSearchText] = useState('');
  const [showFilterMenu, setShowFilterMenu] = useState(false);
  const [selectedFilter, setSelectedFilter] = useState<'all' | 'synced' | 'local'>('all');
  const [sortBy, setSortBy] = useState<'date' | 'title'>('date');
  const [showSearchModal, setShowSearchModal] = useState(false);

  // Database state
  const [medicalRecords, setMedicalRecords] = useState<MedicalRecordDocument[]>([]);
  const [userData, setUserData] = useState<UserDocument | null>(null);
  const [loading, setLoading] = useState(true);

  // Load medical records on component mount
  useEffect(() => {
    loadMedicalRecords();
  }, []);

  const loadMedicalRecords = async () => {
    try {
      const medicalRecordRepo = new PouchMedicalRecordRepository();
      const userRepo = new PouchUserRepository();

      // Get current patient user
      const users = await userRepo.getAllUsers();
      const patientUser = users.find(user => user.role === 'patient');

      if (patientUser) {
        setUserData(patientUser);

        // Get medical records for this patient
        const records = await medicalRecordRepo.getRecordsByPatient(patientUser._id);
        setMedicalRecords(records);
      } else {
        console.warn('No patient user found');
        setMedicalRecords([]);
      }
    } catch (error) {
      console.error('Error loading medical records:', error);
      setMedicalRecords([]);
    } finally {
      setLoading(false);
    }
  };

  const getFilteredAndSortedRecords = () => {
    let filtered = medicalRecords;

    // Apply text search filter
    if (searchText.trim()) {
      const searchLower = searchText.toLowerCase();
      filtered = filtered.filter(record =>
        record.title.toLowerCase().includes(searchLower) ||
        record.content.toLowerCase().includes(searchLower)
      );
    }

    // Apply status filter
    if (selectedFilter !== 'all') {
      filtered = filtered.filter(record => {
        const isSynced = record.syncStatus === 'synced';
        return selectedFilter === 'synced' ? isSynced : !isSynced;
      });
    }

    // Sort records
    const sorted = [...filtered].sort((a, b) => {
      if (sortBy === 'date') {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      } else {
        return a.title.localeCompare(b.title);
      }
    });

    return sorted;
  };

  const filteredRecords = getFilteredAndSortedRecords();

  const handleRecordPress = (recordId: string) => {
    router.push(`/patient/record-detail?id=${recordId}`);
  };

  const handleFilterSelect = (filter: 'all' | 'synced' | 'local') => {
    setSelectedFilter(filter);
    setShowFilterMenu(false);
  };

  const handleSortSelect = (sort: 'date' | 'title') => {
    setSortBy(sort);
    setShowFilterMenu(false);
  };

  const renderRecord = ({ item }: { item: MedicalRecordDocument }) => (
    <TouchableOpacity
      style={styles.recordCard}
      onPress={() => handleRecordPress(item._id)}
      activeOpacity={0.7}
    >
      <View style={styles.recordHeader}>
        <Text style={styles.recordTitle}>{item.title}</Text>
        <View style={[
          styles.syncBadge,
          item.syncStatus === 'synced' ? styles.syncedBadge : styles.localBadge
        ]}>
          <Text style={[
            styles.syncBadgeText,
            item.syncStatus === 'synced' ? styles.syncedText : styles.localText
          ]}>
            {item.syncStatus === 'synced' ? '✓✓ Synced' : '✓ Local'}
          </Text>
        </View>
      </View>
      <Text style={styles.recordPreview}>{item.content}</Text>
      <View style={styles.recordFooter}>
        <Text style={styles.recordDate}>
          {new Date(item.createdAt).toLocaleDateString()} at {new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </Text>
        <Text style={styles.recordArrow}>→</Text>
      </View>
    </TouchableOpacity>
  );

  const getFullName = (user: UserDocument | null) => {
    if (!user) return 'Unknown Patient';
    const parts = [user.firstName, user.middleName, user.lastName].filter(Boolean);
    return parts.join(' ');
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.patientInfo}>
          <Text style={styles.patientName}>
            {loading ? 'Loading...' : getFullName(userData)}
          </Text>
          <Text style={styles.patientId}>
            ID: {userData?._id?.substring(0, 8).toUpperCase() || 'Loading...'}
          </Text>
        </View>

        {/* Action Buttons */}
        <View style={styles.actionButtons}>
          <TouchableOpacity 
            style={styles.actionButton}
            onPress={() => setShowSearchModal(true)}
          >
            <Text style={styles.iconText}>🔍</Text>
            <Text style={styles.actionButtonText}>Search</Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={[styles.actionButton, styles.filterButtonActive]}
            onPress={() => setShowFilterMenu(!showFilterMenu)}
          >
            <Text style={styles.iconText}>⚙</Text>
            <Text style={styles.actionButtonText}>Filter</Text>
            {(selectedFilter !== 'all' || sortBy !== 'date') && (
              <View style={styles.filterBadge} />
            )}
          </TouchableOpacity>
        </View>

        {/* Filter Menu */}
        {showFilterMenu && (
          <View style={styles.filterMenu}>
            <View style={styles.filterSection}>
              <Text style={styles.filterMenuHeader}>FILTER BY STATUS</Text>
              <TouchableOpacity 
                style={styles.filterOption}
                onPress={() => handleFilterSelect('all')}
              >
                <Text style={styles.filterOptionText}>All Records</Text>
                {selectedFilter === 'all' && <Text style={styles.checkmark}>✓</Text>}
              </TouchableOpacity>
              <TouchableOpacity 
                style={styles.filterOption}
                onPress={() => handleFilterSelect('synced')}
              >
                <Text style={styles.filterOptionText}>Synced Only</Text>
                {selectedFilter === 'synced' && <Text style={styles.checkmark}>✓</Text>}
              </TouchableOpacity>
              <TouchableOpacity 
                style={styles.filterOption}
                onPress={() => handleFilterSelect('local')}
              >
                <Text style={styles.filterOptionText}>Local Only</Text>
                {selectedFilter === 'local' && <Text style={styles.checkmark}>✓</Text>}
              </TouchableOpacity>
            </View>

            <View style={styles.filterSection}>
              <Text style={styles.filterMenuHeader}>SORT BY</Text>
              <TouchableOpacity 
                style={styles.filterOption}
                onPress={() => handleSortSelect('date')}
              >
                <Text style={styles.filterOptionText}>Date (Newest First)</Text>
                {sortBy === 'date' && <Text style={styles.checkmark}>✓</Text>}
              </TouchableOpacity>
              <TouchableOpacity 
                style={styles.filterOption}
                onPress={() => handleSortSelect('title')}
              >
                <Text style={styles.filterOptionText}>Title (A-Z)</Text>
                {sortBy === 'title' && <Text style={styles.checkmark}>✓</Text>}
              </TouchableOpacity>
            </View>

            {(selectedFilter !== 'all' || sortBy !== 'date') && (
              <TouchableOpacity 
                style={styles.clearFilters}
                onPress={() => {
                  setSelectedFilter('all');
                  setSortBy('date');
                }}
              >
                <Text style={styles.clearFilterText}>Clear All Filters</Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      </View>

      {/* Records Section */}
      <View style={styles.recordsSection}>
        <Text style={styles.sectionTitle}>
          Medical Records ({loading ? '...' : filteredRecords.length})
        </Text>
      </View>

      {/* Records List */}
      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#3b82f6" />
          <Text style={styles.loadingText}>Loading medical records...</Text>
        </View>
      ) : (
        <FlatList
          data={filteredRecords}
          renderItem={renderRecord}
          keyExtractor={(item) => item._id}
          contentContainerStyle={styles.recordsList}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>No medical records found</Text>
            </View>
          }
        />
      )}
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
    paddingTop: 60,
    paddingBottom: 20,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  patientInfo: {
    marginBottom: 20,
  },
  patientName: {
    fontSize: 22,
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
  actionButtons: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  actionButton: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#000000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  filterButtonActive: {
    position: 'relative',
  },
  iconText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#64748b',
    marginBottom: 4,
  },
  actionButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1e293b',
    fontFamily: 'Arial, sans-serif',
  },
  filterBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#ef4444',
  },
  filterMenu: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 16,
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  filterSection: {
    marginBottom: 16,
  },
  filterMenuHeader: {
    fontSize: 11,
    fontWeight: '700',
    color: '#94a3b8',
    fontFamily: 'Arial, sans-serif',
    letterSpacing: 0.5,
    marginBottom: 12,
  },
  filterOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    backgroundColor: '#ffffff',
    borderRadius: 8,
    marginBottom: 8,
  },
  filterOptionText: {
    fontSize: 14,
    color: '#64748b',
    fontFamily: 'Arial, sans-serif',
  },
  checkmark: {
    fontSize: 16,
    color: '#3b82f6',
    fontWeight: 'bold',
  },
  clearFilters: {
    paddingVertical: 12,
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    marginTop: 8,
  },
  clearFilterText: {
    fontSize: 14,
    color: '#3b82f6',
    fontFamily: 'Arial, sans-serif',
    fontWeight: '600',
  },
  recordsSection: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1e293b',
    fontFamily: 'Arial, sans-serif',
  },
  recordsList: {
    paddingHorizontal: 20,
    paddingBottom: 20,
    gap: 12,
  },
  recordCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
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
  recordHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  recordTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1e293b',
    fontFamily: 'Arial, sans-serif',
    flex: 1,
    marginRight: 12,
  },
  syncBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  syncedBadge: {
    backgroundColor: '#dcfce7',
  },
  localBadge: {
    backgroundColor: '#fef3c7',
  },
  syncBadgeText: {
    fontSize: 10,
    fontWeight: '600',
    fontFamily: 'Arial, sans-serif',
  },
  syncedText: {
    color: '#16a34a',
  },
  localText: {
    color: '#d97706',
  },
  recordPreview: {
    fontSize: 14,
    color: '#64748b',
    fontFamily: 'Arial, sans-serif',
    lineHeight: 20,
    marginBottom: 12,
  },
  recordFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  recordDate: {
    fontSize: 12,
    color: '#94a3b8',
    fontFamily: 'Arial, sans-serif',
  },
  recordArrow: {
    fontSize: 20,
    color: '#cbd5e1',
    fontWeight: 'bold',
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
    marginTop: 12,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyText: {
    fontSize: 16,
    color: '#64748b',
    fontFamily: 'Arial, sans-serif',
    textAlign: 'center',
  },
});
