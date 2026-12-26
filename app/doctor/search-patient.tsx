import { Fonts } from '../../constants/Fonts';
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Platform, StyleSheet, Text, TextInput, View, ActivityIndicator } from 'react-native';
import { useDatabase } from '../../src/hooks/useDatabase';
import { PatientDocument } from '../../src/database/types/pouchdb';
import { formatFullName } from '../../src/utils/nameUtils';
import { formatPatientId } from '../../src/utils/patientNumber';
import { PatientListItem } from '../../src/components/list-items/PatientListItem';
import { BackButton } from '../../components/BackButton';

const PAGE_SIZE = 20;
const SEARCH_DEBOUNCE_MS = 300;

export default function SearchPatient() {
  const router = useRouter();
  const { repositories } = useDatabase();
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [patients, setPatients] = useState<PatientDocument[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [totalPatientCount, setTotalPatientCount] = useState<number>(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  const requestIdRef = useRef(0);
  const loadingMoreRef = useRef(false);
  const isInitialDebounceRef = useRef(true);

  // Debounce the text input so a keystroke does not fire a database query.
  // The initial render already has an empty debounced query, so it does not
  // need a timer (which would also fire a no-op update after mount).
  useEffect(() => {
    if (isInitialDebounceRef.current) {
      isInitialDebounceRef.current = false;
      return;
    }

    const timer = setTimeout(
      () => setDebouncedQuery(searchQuery.trim()),
      SEARCH_DEBOUNCE_MS
    );
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const loadFirstPage = useCallback(
    async (query: string) => {
      if (!repositories?.patient) return;

      const requestId = ++requestIdRef.current;
      setIsLoading(true);
      try {
        const page = query
          ? await repositories.patient.searchPatientsPage(query, { limit: PAGE_SIZE })
          : await repositories.patient.getPatientsPage({ limit: PAGE_SIZE });

        if (requestId !== requestIdRef.current) return;
        setPatients(page.items);
        setNextCursor(page.nextCursor);
        setHasMore(page.hasMore && !!page.nextCursor);
      } catch (error) {
        if (requestId !== requestIdRef.current) return;
        console.error('Error loading patients:', error);
        setPatients([]);
        setNextCursor(null);
        setHasMore(false);
      } finally {
        if (requestId === requestIdRef.current) {
          setIsLoading(false);
        }
      }
    },
    [repositories]
  );

  useEffect(() => {
    loadFirstPage(debouncedQuery);
  }, [debouncedQuery, loadFirstPage]);

  useEffect(() => {
    let cancelled = false;
    if (!repositories?.patient) return;

    repositories.patient
      .getPatientCount()
      .then((count) => {
        if (!cancelled) setTotalPatientCount(count);
      })
      .catch(() => {
        if (!cancelled) setTotalPatientCount(0);
      });

    return () => {
      cancelled = true;
    };
  }, [repositories]);

  const loadMore = useCallback(async () => {
    if (
      !repositories?.patient ||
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
      const page = debouncedQuery
        ? await repositories.patient.searchPatientsPage(debouncedQuery, {
            limit: PAGE_SIZE,
            cursor: nextCursor,
          })
        : await repositories.patient.getPatientsPage({
            limit: PAGE_SIZE,
            cursor: nextCursor,
          });

      if (requestId !== requestIdRef.current) return;

      setPatients((previous) => {
        const seen = new Set(previous.map((patient) => patient._id));
        const additions = page.items.filter((patient) => !seen.has(patient._id));
        return [...previous, ...additions];
      });
      setNextCursor(page.nextCursor);
      setHasMore(page.hasMore && !!page.nextCursor);
    } catch (error) {
      if (requestId === requestIdRef.current) {
        console.error('Error loading more patients:', error);
        setHasMore(false);
      }
    } finally {
      loadingMoreRef.current = false;
      setIsLoadingMore(false);
    }
  }, [repositories, debouncedQuery, nextCursor, hasMore, isLoading]);

  const handlePatientClick = useCallback(
    (id: string, name: string) => {
      router.push(`/doctor/patient-details?id=${id}&name=${encodeURIComponent(name)}`);
    },
    [router]
  );

  const renderItem = useCallback(
    ({ item }: { item: PatientDocument }) => (
      <PatientListItem
        id={item._id}
        displayId={formatPatientId(item)}
        name={formatFullName(item)}
        onPress={handlePatientClick}
      />
    ),
    [handlePatientClick]
  );

  const keyExtractor = useCallback((item: PatientDocument) => item._id, []);

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <BackButton floating />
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
            onChangeText={setSearchQuery}
            autoCapitalize="words"
            autoCorrect={false}
          />
          <Text style={styles.resultCount}>
            {patients.length}{hasMore ? '+' : ''} of {totalPatientCount} patient{totalPatientCount !== 1 ? 's' : ''} found
          </Text>
        </View>
      </View>

      {/* Patient List */}
      <View style={styles.listContainer}>
        {isLoading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#0F8B8D" />
            <Text style={styles.loadingText}>Loading patients...</Text>
          </View>
        ) : (
          <FlatList
            data={patients}
            keyExtractor={keyExtractor}
            renderItem={renderItem}
            showsVerticalScrollIndicator={false}
            initialNumToRender={10}
            windowSize={7}
            maxToRenderPerBatch={10}
            removeClippedSubviews={Platform.OS === 'android'}
            onEndReached={loadMore}
            onEndReachedThreshold={0.5}
            keyboardShouldPersistTaps="handled"
            ListFooterComponent={
              isLoadingMore ? (
                <ActivityIndicator style={styles.footerLoader} color="#0F8B8D" />
              ) : null
            }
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
    backgroundColor: '#F3F9F9',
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
  searchSection: {
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 10,
  },
  searchCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 20,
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
  searchLabel: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#12343B',
    fontFamily: Fonts.system,
    marginBottom: 12,
  },
  searchInput: {
    borderWidth: 1,
    borderColor: '#D6E6E8',
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    backgroundColor: '#ffffff',
    fontFamily: Fonts.system,
    color: '#12343B',
    shadowColor: '#12343B',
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
    color: '#5A7378',
    fontFamily: Fonts.system,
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
  patientIndicator: {
    width: 4,
    height: 40,
    borderRadius: 2,
    backgroundColor: '#0F8B8D',
    marginRight: 16,
  },
  patientContent: {
    flex: 1,
  },
  patientName: {
    fontSize: 18,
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
  patientArrow: {
    width: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  arrowText: {
    fontSize: 16,
    color: '#5A7378',
    fontWeight: 'bold',
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#5A7378',
    fontFamily: Fonts.system,
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#5A7378',
    fontFamily: Fonts.system,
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
    color: '#5A7378',
    fontFamily: Fonts.system,
    marginTop: 16,
    textAlign: 'center',
  },
  footerLoader: {
    paddingVertical: 16,
  },
});