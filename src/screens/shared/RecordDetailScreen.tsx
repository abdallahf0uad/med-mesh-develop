import { Fonts } from '../../../constants/Fonts';
import { useLocalSearchParams } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { PouchMedicalRecordRepository } from '../../database/repositories';
import { MedicalRecordDocument } from '../../database/types/pouchdb';
import { formatDateTime } from '../../utils/dates';
import { AppRole } from '../../types/profile';

export interface RecordDetailScreenProps {
  role: AppRole;
}

export default function RecordDetailScreen({ role }: RecordDetailScreenProps) {
  const params = useLocalSearchParams<{ id?: string; highlight?: string }>();
  const recordId = typeof params.id === 'string' ? params.id : undefined;
  const highlightKeyword = typeof params.highlight === 'string' ? params.highlight : '';
  const scrollViewRef = useRef<ScrollView | null>(null);
  const [hasScrolled, setHasScrolled] = useState(false);
  const [record, setRecord] = useState<MedicalRecordDocument | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const loadRecord = async () => {
      if (!recordId) {
        setError('No record was selected.');
        setIsLoading(false);
        return;
      }

      try {
        const recordRepo = new PouchMedicalRecordRepository();
        const loaded = await recordRepo.getRecord(recordId);
        if (cancelled) return;

        if (loaded) {
          setRecord(loaded);
        } else {
          setError('This record was not found on this device.');
        }
      } catch {
        if (!cancelled) {
          setError('Could not load this record.');
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    loadRecord();

    return () => {
      cancelled = true;
    };
  }, [recordId]);

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#0F8B8D" />
        <Text style={styles.loadingText}>Loading record...</Text>
      </View>
    );
  }

  if (error || !record) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.emptyTitle}>Record not found</Text>
        <Text style={styles.emptySubtitle}>
          {error || 'This record may have been removed or not synced to this device.'}
        </Text>
      </View>
    );
  }

  const isSynced = record.syncStatus === 'synced';
  const dateLabel = formatDateTime(record.createdAt);

  return (
    <View style={styles.container} accessibilityLabel={`${role} record detail`}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerActions}>
          <TouchableOpacity style={styles.actionButton}>
            <Text style={styles.actionText}>Share</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionButton}>
            <Text style={styles.actionText}>Export</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Record Info Header */}
      <View style={styles.recordHeader}>
        <Text style={styles.recordTitle}>{record.title}</Text>
        <Text style={styles.recordDate}>{dateLabel}</Text>
        <View style={styles.statusContainer}>
          <View style={[styles.statusBadge, isSynced ? styles.syncedBadge : styles.localBadge]}>
            <Text style={[styles.statusText, isSynced ? styles.syncedText : styles.localText]}>
              {isSynced ? '✓✓ Synced' : '✓ Stored Locally'}
            </Text>
          </View>
        </View>
      </View>

      {/* Plaintext Document Content */}
      <ScrollView
        ref={scrollViewRef}
        style={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.documentContainer}>
          {highlightKeyword ? (
            <HighlightedText
              text={record.content}
              keyword={highlightKeyword}
              scrollViewRef={scrollViewRef}
              hasScrolled={hasScrolled}
              setHasScrolled={setHasScrolled}
            />
          ) : (
            <Text style={styles.plaintextDocument}>{record.content}</Text>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const HighlightedText = ({
  text,
  keyword,
  scrollViewRef,
  hasScrolled,
  setHasScrolled,
}: {
  text: string;
  keyword: string;
  scrollViewRef: React.RefObject<ScrollView | null>;
  hasScrolled: boolean;
  setHasScrolled: (value: boolean) => void;
}) => {
  const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = text.split(new RegExp(`(${escaped})`, 'gi'));
  let isFirstHighlight = true;

  const handleFirstHighlightLayout = (event: { nativeEvent: { layout: { y: number } } }) => {
    if (!hasScrolled && scrollViewRef.current) {
      const { y } = event.nativeEvent.layout;
      // Scroll to the highlighted text with some offset for better visibility
      setTimeout(() => {
        scrollViewRef.current?.scrollTo({ y: Math.max(0, y - 100), animated: true });
        setHasScrolled(true);
      }, 100);
    }
  };

  return (
    <Text style={styles.plaintextDocument}>
      {parts.map((part, index) => {
        if (part.toLowerCase() === keyword.toLowerCase()) {
          const shouldMeasure = isFirstHighlight;
          isFirstHighlight = false;

          return (
            <Text
              key={index}
              style={styles.highlightedText}
              onLayout={shouldMeasure ? handleFirstHighlightLayout : undefined}
            >
              {part}
            </Text>
          );
        }
        return <Text key={index}>{part}</Text>;
      })}
    </Text>
  );
};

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
  headerActions: {
    flexDirection: 'row',
    gap: 12,
  },
  actionButton: {
    backgroundColor: '#ffffff',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#0F8B8D',
    shadowColor: '#12343B',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  actionText: {
    fontSize: 14,
    color: '#0F8B8D',
    fontWeight: '600',
    fontFamily: Fonts.system,
  },
  recordHeader: {
    backgroundColor: '#ffffff',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#D6E6E8',
  },
  recordTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#12343B',
    fontFamily: Fonts.system,
    marginBottom: 8,
  },
  recordDate: {
    fontSize: 14,
    color: '#5A7378',
    fontFamily: Fonts.system,
    marginBottom: 12,
  },
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  syncedBadge: {
    backgroundColor: '#dcfce7',
  },
  localBadge: {
    backgroundColor: '#fef3c7',
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
    fontFamily: Fonts.system,
  },
  syncedText: {
    color: '#16A085',
  },
  localText: {
    color: '#d97706',
  },
  content: {
    flex: 1,
    padding: 20,
  },
  documentContainer: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 24,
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
  plaintextDocument: {
    fontSize: 14,
    color: '#12343B',
    fontFamily: 'Courier, monospace',
    lineHeight: 22,
    letterSpacing: 0.3,
  },
  highlightedText: {
    backgroundColor: '#fef08a',
    color: '#854d0e',
    fontWeight: 'bold',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F3F9F9',
    paddingHorizontal: 24,
  },
  loadingText: {
    fontSize: 16,
    color: '#5A7378',
    fontFamily: Fonts.system,
    marginTop: 16,
    textAlign: 'center',
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#5A7378',
    fontFamily: Fonts.system,
    marginBottom: 8,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 14,
    color: '#5A7378',
    fontFamily: Fonts.system,
    textAlign: 'center',
  },
});
