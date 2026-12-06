import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Fonts } from '../../../constants/Fonts';

export interface PatientRecordListItemProps {
  id: string;
  title: string;
  preview: string;
  synced: boolean;
  dateLabel: string;
  timeLabel: string;
  onPress: (id: string) => void;
}

/** Memoised record row used on the doctor patient-details screen. */
function PatientRecordListItemBase({
  id,
  title,
  preview,
  synced,
  dateLabel,
  timeLabel,
  onPress,
}: PatientRecordListItemProps) {
  return (
    <TouchableOpacity
      style={styles.recordCard}
      onPress={() => onPress(id)}
      activeOpacity={0.7}
    >
      <View style={styles.recordCardHeader}>
        <Text style={styles.recordTitle}>{title}</Text>
        <View style={[styles.syncBadge, synced ? styles.syncedBadge : styles.localBadge]}>
          <Text style={[styles.syncBadgeText, synced ? styles.syncedText : styles.localText]}>
            {synced ? '✓✓ Synced' : '✓ Local'}
          </Text>
        </View>
      </View>
      <Text style={styles.recordPreview} numberOfLines={2}>
        {preview}
      </Text>
      <View style={styles.recordFooter}>
        <Text style={styles.recordDate}>
          {dateLabel} • {timeLabel}
        </Text>
        <Text style={styles.recordArrow}>›</Text>
      </View>
    </TouchableOpacity>
  );
}

export const PatientRecordListItem = React.memo(PatientRecordListItemBase);

const styles = StyleSheet.create({
  recordCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#12343B',
    shadowOffset: { width: 0, height: 2 },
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
});
