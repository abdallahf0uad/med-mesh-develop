import { Fonts } from '../../constants/Fonts';
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Platform, StyleSheet, Text, TouchableOpacity, View, ActivityIndicator } from 'react-native';
import { useDatabase } from '../../src/hooks/useDatabase';
import { MedicalRecordDocument, UserDocument } from '../../src/database/types/pouchdb';
import { formatDateTime } from '../../src/utils/dates';
import { MedicalRecordListItem } from '../../src/components/list-items/MedicalRecordListItem';
import { BackButton } from '../../components/BackButton';

const PAGE_SIZE = 20;

export default function MedicalRecordsScreen() {
  const router = useRouter();
  const { repositories } = useDatabase();
  const [searchText] = useState('');
  const [showFilterMenu, setShowFilterMenu] = useState(false);
  const [selectedFilter, setSelectedFilter] = useState<'all' | 'synced' | 'local'>('all');
  const [sortBy, setSortBy] = useState<'date' | 'title'>('date');
  const [, setShowSearchModal] = useState(false);

  // Database state
  const [medicalRecords, setMedicalRecords] = useState<MedicalRecordDocument[]>([]);
  const [userData, setUserData] = useState<UserDocument | null>(null);
  const [patientId, setPatientId] = useState<string | null>(null);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  const requestIdRef = useRef(0);
  const loadingMoreRef = useRef(false);

  // Resolve the local patient user and their patient document once, then page
  // through the records linked to that patient document.
  useEffect(() => {
    let cancelled = false;
    if (!repositories?.user) return;

    repositories.user
      .getAllUsers()
      .then(async (users) => {
        if (cancelled) return;
        const patientUser = users.find((user) => user.role === 'patient') ?? null;
        setUserData(patientUser);

        if (!patientUser) {
          setPatientId(null);
          setLoading(false);
          return;
        }

        const localPatient = await repositories.patient.getPatientByCreatedBy(
          patientUser.deviceId
        );
        if (cancelled) return;

        setPatientId(localPatient?._id ?? null);
        if (!localPatient) {
          setLoading(false);
        }
      })
      .catch((error) => {
        if (cancelled) return;
        console.error('Error loading patient user:', error);
        setUserData(null);
        setPatientId(null);
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [repositories]);

  const loadFirstPage = useCallback(
    async (id: string, status: 'all' | 'synced' | 'local') => {
      if (!repositories?.medicalRecord) return;

      const requestId = ++requestIdRef.current;
      setLoading(true);
      try {
        const page = await repositories.medicalRecord.getRecordsByPatientPage(id, {
          limit: PAGE_SIZE,
          status,
        });

        if (requestId !== requestIdRef.current) return;
        setMedicalRecords(page.items);
        setNextCursor(page.nextCursor);
        setHasMore(page.hasMore && !!page.nextCursor);
      } catch (error) {
        if (requestId !== requestIdRef.current) return;
        console.error('Error loading medical records:', error);
        setMedicalRecords([]);
        setNextCursor(null);
        setHasMore(false);
      } finally {
        if (requestId === requestIdRef.current) {
          setLoading(false);
        }
      }
    },
    [repositories]
  );

  useEffect(() => {
    if (!patientId) return;
    loadFirstPage(patientId, selectedFilter);
  }, [patientId, selectedFilter, loadFirstPage]);

  const loadMore = useCallback(async () => {
    if (
      !repositories?.medicalRecord ||
      !patientId ||
      !hasMore ||
      !nextCursor ||
      loading ||
      loadingMoreRef.current
    ) {
      return;
    }

    loadingMoreRef.current = true;
    setLoadingMore(true);
    const requestId = requestIdRef.current;

    try {
      const page = await repositories.medicalRecord.getRecordsByPatientPage(patientId, {
        limit: PAGE_SIZE,
        status: selectedFilter,
        cursor: nextCursor,
      });

      if (requestId !== requestIdRef.current) return;

      setMedicalRecords((previous) => {
        const seen = new Set(previous.map((record) => record._id));
        const additions = page.items.filter((record) => !seen.has(record._id));
        return [...previous, ...additions];
      });
      setNextCursor(page.nextCursor);
      setHasMore(page.hasMore && !!page.nextCursor);
    } catch (error) {
      if (requestId === requestIdRef.current) {
        console.error('Error loading more medical records:', error);
        setHasMore(false);
      }
    } finally {
      loadingMoreRef.current = false;
      setLoadingMore(false);
    }
  }, [repositories, patientId, selectedFilter, nextCursor, hasMore, loading]);

  // Derived list: only the pages already loaded are filtered/sorted in memory.
  const filteredRecords = useMemo(() => {
    let list = medicalRecords;

    if (searchText.trim()) {
      const searchLower = searchText.toLowerCase();
      list = list.filter(
        (record) =>
          record.title.toLowerCase().includes(searchLower) ||
          record.content.toLowerCase().includes(searchLower)
      );
    }

    if (sortBy === 'title') {
      list = [...list].sort((a, b) => a.title.localeCompare(b.title));
    }

    return list;
  }, [medicalRecords, searchText, sortBy]);

  const handleRecordPress = useCallback(
    (recordId: string) => {
      router.push(`/patient/record-detail?id=${recordId}`);
    },
    [router]
  );

  const renderRecord = useCallback(
    ({ item }: { item: MedicalRecordDocument }) => (
      <MedicalRecordListItem
        id={item._id}
        title={item.title}
        preview={item.content}
        synced={item.syncStatus === 'synced'}
        dateLabel={formatDateTime(item.createdAt)}
        onPress={handleRecordPress}
      />
    ),
    [handleRecordPress]
  );

  const keyExtractor = useCallback((item: MedicalRecordDocument) => item._id, []);

  const handleFilterSelect = (filter: 'all' | 'synced' | 'local') => {
    setSelectedFilter(filter);
    setShowFilterMenu(false);
  };

  const handleSortSelect = (sort: 'date' | 'title') => {
    setSortBy(sort);
    setShowFilterMenu(false);
  };

  const getFullName = (user: UserDocument | null) => {
    if (!user) return 'Unknown Patient';
    const parts = [user.firstName, user.middleName, user.lastName].filter(Boolean);
    return parts.join(' ');
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <BackButton floating />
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
          Medical Records ({loading ? '...' : `${filteredRecords.length}${hasMore ? '+' : ''}`})
        </Text>
      </View>

      {/* Records List */}
      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#0F8B8D" />
          <Text style={styles.loadingText}>Loading medical records...</Text>
        </View>
      ) : (
        <FlatList
          data={filteredRecords}
          renderItem={renderRecord}
          keyExtractor={keyExtractor}
          contentContainerStyle={styles.recordsList}
          showsVerticalScrollIndicator={false}
          initialNumToRender={10}
          windowSize={7}
          maxToRenderPerBatch={10}
          removeClippedSubviews={Platform.OS === 'android'}
          onEndReached={loadMore}
          onEndReachedThreshold={0.5}
          ListFooterComponent={
            loadingMore ? (
              <ActivityIndicator style={styles.footerLoader} color="#0F8B8D" />
            ) : null
          }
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
    backgroundColor: '#F3F9F9',
  },
  header: {
    backgroundColor: '#ffffff',
    paddingTop: 60,
    paddingBottom: 20,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#D6E6E8',
  },
  patientInfo: {
    marginBottom: 20,
  },
  patientName: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#12343B',
    fontFamily: Fonts.system,
    marginBottom: 4,
  },
  patientId: {
    fontSize: 14,
    color: '#5A7378',
    fontFamily: Fonts.system,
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
    borderColor: '#D6E6E8',
    shadowColor: '#12343B',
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
    color: '#5A7378',
    marginBottom: 4,
  },
  actionButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#12343B',
    fontFamily: Fonts.system,
  },
  filterBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#D64545',
  },
  filterMenu: {
    backgroundColor: '#F3F9F9',
    borderRadius: 12,
    padding: 16,
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#D6E6E8',
  },
  filterSection: {
    marginBottom: 16,
  },
  filterMenuHeader: {
    fontSize: 11,
    fontWeight: '700',
    color: '#5A7378',
    fontFamily: Fonts.system,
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
    color: '#5A7378',
    fontFamily: Fonts.system,
  },
  checkmark: {
    fontSize: 16,
    color: '#0F8B8D',
    fontWeight: 'bold',
  },
  clearFilters: {
    paddingVertical: 12,
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#D6E6E8',
    marginTop: 8,
  },
  clearFilterText: {
    fontSize: 14,
    color: '#0F8B8D',
    fontFamily: Fonts.system,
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
    color: '#12343B',
    fontFamily: Fonts.system,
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
  recordHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  recordTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#12343B',
    fontFamily: Fonts.system,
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
    fontFamily: Fonts.system,
  },
  syncedText: {
    color: '#16A085',
  },
  localText: {
    color: '#d97706',
  },
  recordPreview: {
    fontSize: 14,
    color: '#5A7378',
    fontFamily: Fonts.system,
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
    color: '#5A7378',
    fontFamily: Fonts.system,
  },
  recordArrow: {
    fontSize: 20,
    color: '#D6E6E8',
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
    color: '#5A7378',
    fontFamily: Fonts.system,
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
    color: '#5A7378',
    fontFamily: Fonts.system,
    textAlign: 'center',
  },
  footerLoader: {
    paddingVertical: 16,
  },
});
