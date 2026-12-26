import { Fonts } from '../../constants/Fonts';
import { format } from 'date-fns'; // Install date-fns for date formatting
import { useRouter, useLocalSearchParams, useFocusEffect } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import {
    FlatList,
    Modal,
    Platform,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
    ActivityIndicator,
    Alert
} from 'react-native';
import { useNearbyConnection } from '../../context/NearbyConnectionContext';
import { useDatabase } from '../../src/hooks/useDatabase';
import { PatientDocument, MedicalRecordDocument } from '../../src/database/types/pouchdb';
import { formatFullName } from '../../src/utils/nameUtils';
import { formatPatientId } from '../../src/utils/patientNumber';
import { PatientRecordListItem } from '../../src/components/list-items/PatientRecordListItem';
import { RecordSearchResultItem } from '../../src/components/list-items/RecordSearchResultItem';
import { BackButton } from '../../components/BackButton';

const PAGE_SIZE = 20;

// Fallback hook for web platforms
const useNearbyConnectionFallback = () => {
  return { hasSynced: false };
};

// Resolved once per platform, so hook order never changes between renders
const useConnection = Platform.OS === 'web' ? useNearbyConnectionFallback : useNearbyConnection;

export default function PatientDetails() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string; name?: string }>();
  const patientId = params.id;
  const { repositories } = useDatabase();

  // Use fallback hook on web platforms to avoid provider errors
  const { hasSynced } = useConnection();
  const [searchText, setSearchText] = useState('');
  const [showFilterMenu, setShowFilterMenu] = useState(false);
  const [activeFilter, setActiveFilter] = useState<'all' | 'synced' | 'local' | 'recent'>('all');
  const [sortBy, setSortBy] = useState<'date-desc' | 'date-asc' | 'title-asc' | 'title-desc'>('date-desc');
  const [showSearchModal, setShowSearchModal] = useState(false);
  const [searchResults, setSearchResults] = useState<Array<{
    recordId: string;
    recordTitle: string;
    matches: Array<{ text: string; keyword: string }>;
  }>>([]);

  // UI record type for display
  interface UIRecord {
    id: string;
    title: string;
    text: string;
    fullText: string;
    sender: 'patient' | 'doctor';
    synced: boolean;
    time: string;
    date: string;
    createdAtMs: number;
    keywords: string[];
  }

  // Database state
  const [patient, setPatient] = useState<PatientDocument | null>(null);
  const [records, setRecords] = useState<UIRecord[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  const requestIdRef = useRef(0);
  const loadingMoreRef = useRef(false);

  // Convert database records to UI format
  const convertRecordsToUIFormat = useCallback((dbRecords: MedicalRecordDocument[]): UIRecord[] => {
    return dbRecords.map(record => ({
      id: record._id,
      title: record.title,
      text: record.content.length > 150 ? record.content.substring(0, 150) + '...' : record.content,
      fullText: record.content,
      sender: record.author.type,
      synced: record.syncStatus === 'synced',
      time: format(new Date(record.createdAt), 'hh:mm a'),
      date: format(new Date(record.createdAt), 'yyyy-MM-dd'),
      createdAtMs: new Date(record.createdAt).getTime(),
      keywords: record.content.toLowerCase().split(' ').filter((word: string, index: number, arr: string[]) =>
        word.length > 3 && arr.indexOf(word) === index
      ).slice(0, 10),
    }));
  }, []);

  const loadPatientData = useCallback(async () => {
    if (!patientId || !repositories) return;

    const requestId = ++requestIdRef.current;
    setIsLoading(true);
    try {
      const patientData = await repositories.patient.getPatient(patientId);
      if (!patientData) {
        Alert.alert('Error', 'Patient not found');
        router.back();
        return;
      }

      if (requestId !== requestIdRef.current) return;
      setPatient(patientData as unknown as PatientDocument);

      // Only the first page of records is read; more pages load on scroll.
      const page = await repositories.medicalRecord.getRecordsByPatientPage(patientId, {
        limit: PAGE_SIZE,
      });

      if (requestId !== requestIdRef.current) return;
      setRecords(convertRecordsToUIFormat(page.items));
      setNextCursor(page.nextCursor);
      setHasMore(page.hasMore && !!page.nextCursor);
    } catch (error) {
      if (requestId !== requestIdRef.current) return;
      console.error('Error loading patient data:', error);
      Alert.alert('Error', 'Failed to load patient data');
    } finally {
      if (requestId === requestIdRef.current) {
        setIsLoading(false);
      }
    }
  }, [patientId, repositories, router, convertRecordsToUIFormat]);

  // Load patient data and the first records page when the screen gains focus.
  useFocusEffect(
    useCallback(() => {
      loadPatientData();
    }, [loadPatientData])
  );

  const loadMoreRecords = useCallback(async () => {
    if (
      !patientId ||
      !repositories?.medicalRecord ||
      !hasMore ||
      !nextCursor ||
      isLoading ||
      loadingMoreRef.current
    ) {
      return;
    }

    loadingMoreRef.current = true;
    setIsLoadingMore(true);
    const requestId = requestIdRef.current;

    try {
      const page = await repositories.medicalRecord.getRecordsByPatientPage(patientId, {
        limit: PAGE_SIZE,
        cursor: nextCursor,
      });

      if (requestId !== requestIdRef.current) return;

      const additions = convertRecordsToUIFormat(page.items);
      setRecords((previous) => {
        const seen = new Set(previous.map((record) => record.id));
        return [...previous, ...additions.filter((record) => !seen.has(record.id))];
      });
      setNextCursor(page.nextCursor);
      setHasMore(page.hasMore && !!page.nextCursor);
    } catch (error) {
      if (requestId === requestIdRef.current) {
        console.error('Error loading more records:', error);
        setHasMore(false);
      }
    } finally {
      loadingMoreRef.current = false;
      setIsLoadingMore(false);
    }
  }, [patientId, repositories, hasMore, nextCursor, isLoading, convertRecordsToUIFormat]);

  // Derived list: only the pages already loaded are filtered/sorted in memory.
  const filteredRecords = useMemo(() => {
    let filtered = records;

    switch (activeFilter) {
      case 'synced':
        filtered = filtered.filter((record) => record.synced);
        break;
      case 'local':
        filtered = filtered.filter((record) => !record.synced);
        break;
      case 'recent':
        filtered = [...filtered]
          .sort((a, b) => b.createdAtMs - a.createdAtMs)
          .slice(0, 5);
        break;
      case 'all':
      default:
        break;
    }

    if (searchText.trim()) {
      const searchLower = searchText.toLowerCase();
      filtered = filtered.filter(
        (record) =>
          record.text.toLowerCase().includes(searchLower) ||
          record.title.toLowerCase().includes(searchLower) ||
          record.keywords.some((keyword) => keyword.toLowerCase().includes(searchLower))
      );
    }

    switch (sortBy) {
      case 'date-desc':
        filtered = [...filtered].sort((a, b) => b.createdAtMs - a.createdAtMs);
        break;
      case 'date-asc':
        filtered = [...filtered].sort((a, b) => a.createdAtMs - b.createdAtMs);
        break;
      case 'title-asc':
        filtered = [...filtered].sort((a, b) => a.title.localeCompare(b.title));
        break;
      case 'title-desc':
        filtered = [...filtered].sort((a, b) => b.title.localeCompare(a.title));
        break;
    }

    return filtered;
  }, [records, searchText, activeFilter, sortBy]);

  // Flatten grouped search matches so the modal can use a virtualised list.
  const flatSearchResults = useMemo(() => {
    const flattened: Array<{
      key: string;
      recordId: string;
      recordTitle: string;
      text: string;
      keyword: string;
      showTitle: boolean;
    }> = [];

    searchResults.forEach((result) => {
      result.matches.forEach((match, matchIndex) => {
        flattened.push({
          key: `${result.recordId}-${matchIndex}`,
          recordId: result.recordId,
          recordTitle: result.recordTitle,
          text: match.text,
          keyword: match.keyword,
          showTitle: matchIndex === 0,
        });
      });
    });

    return flattened;
  }, [searchResults]);

  const handleFilterSelect = (filter: 'all' | 'synced' | 'local' | 'recent') => {
    setActiveFilter(filter);
    setShowFilterMenu(false);
  };

  const handleSortSelect = (sort: 'date-desc' | 'date-asc' | 'title-asc' | 'title-desc') => {
    setSortBy(sort);
    setShowFilterMenu(false);
  };

  const handleSearch = (text: string) => {
    setSearchText(text);
    
    if (text.trim().length < 2) {
      setSearchResults([]);
      return;
    }

    const searchLower = text.toLowerCase();
    const results: Array<{
      recordId: string;
      recordTitle: string;
      matches: Array<{ text: string; keyword: string }>;
    }> = [];

    records.forEach(record => {
      const matches: Array<{ text: string; keyword: string }> = [];
      const fullText = (record as any).fullText || record.text;
      const sentences = fullText.split(/[.!?\n]+/).filter((s: string) => s.trim());
      
      sentences.forEach((sentence: string) => {
        if (sentence.toLowerCase().includes(searchLower)) {
          matches.push({
            text: sentence.trim(),
            keyword: searchLower
          });
        }
      });

      if (matches.length > 0) {
        results.push({
          recordId: record.id,
          recordTitle: record.title,
          matches: matches.slice(0, 3) // Limit to 3 matches per record
        });
      }
    });

    setSearchResults(results);
  };

  const handleSearchResultClick = useCallback(
    (recordId: string, keyword: string) => {
      setShowSearchModal(false);
      setSearchText('');
      setSearchResults([]);
      router.push(`/doctor/record-detail?id=${recordId}&highlight=${encodeURIComponent(keyword)}`);
    },
    [router]
  );

  useEffect(() => {
    if (hasSynced) {
      setRecords((previous) =>
        previous.map((record) =>
          record.synced ? record : { ...record, synced: true }
        )
      );
    }
  }, [hasSynced]);

  const handleRecordPress = useCallback(
    (recordId: string) => {
      router.push(`/doctor/record-detail?id=${recordId}`);
    },
    [router]
  );

  const renderRecord = useCallback(
    ({ item }: { item: UIRecord }) => (
      <PatientRecordListItem
        id={item.id}
        title={item.title}
        preview={item.text}
        synced={item.synced}
        dateLabel={format(new Date(item.date), 'MMM dd, yyyy')}
        timeLabel={item.time}
        onPress={handleRecordPress}
      />
    ),
    [handleRecordPress]
  );

  const keyExtractor = useCallback((item: UIRecord) => item.id, []);

  const renderSearchResult = useCallback(
    ({ item }: { item: (typeof flatSearchResults)[number] }) => (
      <RecordSearchResultItem
        recordId={item.recordId}
        title={item.recordTitle}
        text={item.text}
        keyword={item.keyword}
        showTitle={item.showTitle}
        onPress={handleSearchResultClick}
      />
    ),
    [handleSearchResultClick]
  );

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#0F8B8D" />
        <Text style={styles.loadingText}>Loading patient data...</Text>
      </View>
    );
  }

  if (!patient) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.errorText}>Patient not found</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Patient Header */}
      <View style={styles.patientHeader}>
        <BackButton floating />
        <View>
          <Text style={styles.patientName}>{formatFullName(patient)}</Text>
          <Text style={styles.patientId}>Patient ID: {formatPatientId(patient)}</Text>
        </View>
      </View>

      {/* Action Buttons */}
      <View style={styles.actionBar}>
        <TouchableOpacity style={styles.actionButton} onPress={() => setShowSearchModal(true)}>
          <View style={styles.iconCircle}>
            <Text style={styles.iconText}>⌕</Text>
          </View>
          <Text style={styles.actionButtonText}>Search</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.actionButton} onPress={() => setShowFilterMenu(!showFilterMenu)}>
          <View style={[styles.iconCircle, activeFilter !== 'all' && styles.activeFilterIcon]}>
            <Text style={[styles.iconText, activeFilter !== 'all' && styles.activeFilterText]}>⋮</Text>
          </View>
          <Text style={styles.actionButtonText}>Filter</Text>
          {activeFilter !== 'all' && (
            <View style={styles.filterBadge}>
              <Text style={styles.filterBadgeText}>•</Text>
            </View>
          )}
        </TouchableOpacity>
        
        <TouchableOpacity
          style={[styles.actionButton, styles.addButton]}
          onPress={() => router.push({
            pathname: '/doctor/add-record',
            params: {
              patientId: patientId,
              patientName: formatFullName(patient)
            }
          })}
        >
          <View style={[styles.iconCircle, styles.addIconCircle]}>
            <Text style={[styles.iconText, styles.addIconText]}>+</Text>
          </View>
          <Text style={[styles.actionButtonText, styles.addButtonText]}>Add Record</Text>
        </TouchableOpacity>
      </View>

      {/* Filter Menu */}
      {showFilterMenu && (
        <View style={styles.filterMenu}>
          <Text style={styles.filterMenuHeader}>FILTER BY</Text>
          
          <TouchableOpacity 
            style={[styles.filterOption, activeFilter === 'all' && styles.activeFilterOption]}
            onPress={() => handleFilterSelect('all')}
          >
            <Text style={[styles.filterOptionText, activeFilter === 'all' && styles.activeFilterOptionText]}>
              All Records
            </Text>
            {activeFilter === 'all' && <Text style={styles.checkmark}>✓</Text>}
          </TouchableOpacity>

          <TouchableOpacity 
            style={[styles.filterOption, activeFilter === 'synced' && styles.activeFilterOption]}
            onPress={() => handleFilterSelect('synced')}
          >
            <Text style={[styles.filterOptionText, activeFilter === 'synced' && styles.activeFilterOptionText]}>
              Synced Only
            </Text>
            {activeFilter === 'synced' && <Text style={styles.checkmark}>✓</Text>}
          </TouchableOpacity>

          <TouchableOpacity 
            style={[styles.filterOption, activeFilter === 'local' && styles.activeFilterOption]}
            onPress={() => handleFilterSelect('local')}
          >
            <Text style={[styles.filterOptionText, activeFilter === 'local' && styles.activeFilterOptionText]}>
              Local Only
            </Text>
            {activeFilter === 'local' && <Text style={styles.checkmark}>✓</Text>}
          </TouchableOpacity>

          <TouchableOpacity 
            style={[styles.filterOption, activeFilter === 'recent' && styles.activeFilterOption]}
            onPress={() => handleFilterSelect('recent')}
          >
            <Text style={[styles.filterOptionText, activeFilter === 'recent' && styles.activeFilterOptionText]}>
              Recent (Last 5)
            </Text>
            {activeFilter === 'recent' && <Text style={styles.checkmark}>✓</Text>}
          </TouchableOpacity>

          <View style={styles.filterDivider} />
          
          <Text style={styles.filterMenuHeader}>SORT BY</Text>

          <TouchableOpacity 
            style={[styles.filterOption, sortBy === 'date-desc' && styles.activeFilterOption]}
            onPress={() => handleSortSelect('date-desc')}
          >
            <Text style={[styles.filterOptionText, sortBy === 'date-desc' && styles.activeFilterOptionText]}>
              Date (Newest First)
            </Text>
            {sortBy === 'date-desc' && <Text style={styles.checkmark}>✓</Text>}
          </TouchableOpacity>

          <TouchableOpacity 
            style={[styles.filterOption, sortBy === 'date-asc' && styles.activeFilterOption]}
            onPress={() => handleSortSelect('date-asc')}
          >
            <Text style={[styles.filterOptionText, sortBy === 'date-asc' && styles.activeFilterOptionText]}>
              Date (Oldest First)
            </Text>
            {sortBy === 'date-asc' && <Text style={styles.checkmark}>✓</Text>}
          </TouchableOpacity>

          <TouchableOpacity 
            style={[styles.filterOption, sortBy === 'title-asc' && styles.activeFilterOption]}
            onPress={() => handleSortSelect('title-asc')}
          >
            <Text style={[styles.filterOptionText, sortBy === 'title-asc' && styles.activeFilterOptionText]}>
              Title (A-Z)
            </Text>
            {sortBy === 'title-asc' && <Text style={styles.checkmark}>✓</Text>}
          </TouchableOpacity>

          <TouchableOpacity 
            style={[styles.filterOption, sortBy === 'title-desc' && styles.activeFilterOption]}
            onPress={() => handleSortSelect('title-desc')}
          >
            <Text style={[styles.filterOptionText, sortBy === 'title-desc' && styles.activeFilterOptionText]}>
              Title (Z-A)
            </Text>
            {sortBy === 'title-desc' && <Text style={styles.checkmark}>✓</Text>}
          </TouchableOpacity>
        </View>
      )}

      {/* Medical Records Section */}
      <View style={styles.recordsSection}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Medical Records</Text>
          {activeFilter !== 'all' && (
            <TouchableOpacity onPress={() => setActiveFilter('all')}>
              <Text style={styles.clearFilterText}>Clear Filter</Text>
            </TouchableOpacity>
          )}
        </View>
        <FlatList
          style={styles.recordsContainer}
          data={filteredRecords}
          renderItem={renderRecord}
          keyExtractor={keyExtractor}
          showsVerticalScrollIndicator={false}
          initialNumToRender={10}
          windowSize={7}
          maxToRenderPerBatch={10}
          removeClippedSubviews={Platform.OS === 'android'}
          onEndReached={loadMoreRecords}
          onEndReachedThreshold={0.5}
          ListFooterComponent={
            isLoadingMore ? (
              <ActivityIndicator style={styles.footerLoader} color="#0F8B8D" />
            ) : null
          }
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Text style={styles.emptyStateTitle}>No medical records yet</Text>
              <Text style={styles.emptyStateSubtitle}>
                Add a record to see it here.
              </Text>
            </View>
          }
        />
      </View>

      {/* Search Modal */}
      <Modal
        visible={showSearchModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowSearchModal(false)}
      >
        <View style={styles.searchModalOverlay}>
          <View style={styles.searchModalContent}>
            <View style={styles.searchModalHeader}>
              <Text style={styles.searchModalTitle}>Search Records</Text>
              <TouchableOpacity onPress={() => {
                setShowSearchModal(false);
                setSearchText('');
                setSearchResults([]);
              }}>
                <Text style={styles.searchModalClose}>✕</Text>
              </TouchableOpacity>
            </View>

            <TextInput
              style={styles.searchInput}
              placeholder="Type to search in records..."
              value={searchText}
              onChangeText={handleSearch}
              autoFocus={true}
              placeholderTextColor="#5A7378"
            />

            {searchText.trim().length > 0 && searchResults.length === 0 && (
              <View style={styles.noResultsContainer}>
                <Text style={styles.noResultsText}>No matches found</Text>
              </View>
            )}

            <FlatList
              style={styles.searchResultsContainer}
              data={flatSearchResults}
              renderItem={renderSearchResult}
              keyExtractor={(item) => item.key}
              showsVerticalScrollIndicator={false}
              initialNumToRender={10}
              windowSize={7}
              maxToRenderPerBatch={10}
              removeClippedSubviews={Platform.OS === 'android'}
              keyboardShouldPersistTaps="handled"
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F3F9F9',
  },
  patientHeader: {
    backgroundColor: '#ffffff',
    paddingVertical: 24,
    paddingHorizontal: 24,
    borderBottomWidth: 1,
    borderBottomColor: '#D6E6E8',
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
  actionBar: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 16,
    gap: 12,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#D6E6E8',
  },
  actionButton: {
    flex: 1,
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F3F9F9',
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#D6E6E8',
    gap: 6,
  },
  addButton: {
    backgroundColor: '#0F8B8D',
    borderColor: '#0F8B8D',
  },
  iconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#D6E6E8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addIconCircle: {
    backgroundColor: '#ffffff',
  },
  iconText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#5A7378',
  },
  addIconText: {
    color: '#0F8B8D',
  },
  actionButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#12343B',
    fontFamily: Fonts.system,
  },
  addButtonText: {
    color: '#ffffff',
  },
  activeFilterIcon: {
    backgroundColor: '#0F8B8D',
  },
  activeFilterText: {
    color: '#ffffff',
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
  filterBadgeText: {
    fontSize: 8,
    color: '#D64545',
  },
  filterMenu: {
    backgroundColor: '#ffffff',
    marginHorizontal: 20,
    marginTop: 8,
    marginBottom: 8,
    borderRadius: 12,
    shadowColor: '#12343B',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 5,
    borderWidth: 1,
    borderColor: '#D6E6E8',
    overflow: 'hidden',
  },
  filterMenuHeader: {
    fontSize: 11,
    fontWeight: '700',
    color: '#5A7378',
    fontFamily: Fonts.system,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
    letterSpacing: 0.5,
  },
  filterDivider: {
    height: 8,
    backgroundColor: '#F3F9F9',
    marginVertical: 4,
  },
  filterOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E6F5F5',
  },
  activeFilterOption: {
    backgroundColor: '#E6F5F5',
  },
  filterOptionText: {
    fontSize: 14,
    color: '#5A7378',
    fontFamily: Fonts.system,
    fontWeight: '500',
  },
  activeFilterOptionText: {
    color: '#0F8B8D',
    fontWeight: '600',
  },
  checkmark: {
    fontSize: 16,
    color: '#0F8B8D',
    fontWeight: 'bold',
  },
  recordsSection: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#12343B',
    fontFamily: Fonts.system,
  },
  clearFilterText: {
    fontSize: 14,
    color: '#0F8B8D',
    fontFamily: Fonts.system,
    fontWeight: '600',
  },
  recordsContainer: {
    flex: 1,
  },
  footerLoader: {
    paddingVertical: 16,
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
    shadowRadius: 4,
    elevation: 2,
    borderWidth: 1,
    borderColor: '#D6E6E8',
  },
  recordCardHeader: {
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
    marginRight: 8,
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
  searchModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  searchModalContent: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    width: '100%',
    maxWidth: 600,
    maxHeight: '80%',
    shadowColor: '#12343B',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 10,
  },
  searchModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#D6E6E8',
  },
  searchModalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#12343B',
    fontFamily: Fonts.system,
  },
  searchModalClose: {
    fontSize: 22,
    color: '#5A7378',
    fontWeight: 'bold',
  },
  searchInput: {
    backgroundColor: '#F3F9F9',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    fontFamily: Fonts.system,
    borderWidth: 1,
    borderColor: '#D6E6E8',
    margin: 20,
    marginBottom: 12,
  },
  noResultsContainer: {
    padding: 40,
    alignItems: 'center',
  },
  noResultsText: {
    fontSize: 14,
    color: '#5A7378',
    fontFamily: Fonts.system,
  },
  searchResultsContainer: {
    maxHeight: 400,
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  searchResultGroup: {
    marginBottom: 20,
  },
  searchResultTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#0F8B8D',
    fontFamily: Fonts.system,
    marginBottom: 8,
  },
  searchResultItem: {
    backgroundColor: '#F3F9F9',
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#D6E6E8',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  searchResultText: {
    fontSize: 14,
    color: '#12343B',
    fontFamily: Fonts.system,
    lineHeight: 20,
    flex: 1,
    marginRight: 8,
  },
  searchResultArrow: {
    fontSize: 18,
    color: '#D6E6E8',
    fontWeight: 'bold',
  },
  highlightedKeyword: {
    backgroundColor: '#fef08a',
    color: '#854d0e',
    fontWeight: 'bold',
    paddingHorizontal: 2,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F3F9F9',
  },
  loadingText: {
    fontSize: 16,
    color: '#5A7378',
    fontFamily: Fonts.system,
    marginTop: 16,
    textAlign: 'center',
  },
  errorText: {
    fontSize: 16,
    color: '#D64545',
    fontFamily: Fonts.system,
    textAlign: 'center',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 40,
    paddingHorizontal: 24,
  },
  emptyStateTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#5A7378',
    fontFamily: Fonts.system,
    marginBottom: 8,
    textAlign: 'center',
  },
  emptyStateSubtitle: {
    fontSize: 14,
    color: '#5A7378',
    fontFamily: Fonts.system,
    textAlign: 'center',
  },
});