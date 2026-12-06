import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Fonts } from '../../../constants/Fonts';

export interface MedicalRecordListItemProps {
  id: string;
  title: string;
  preview: string;
  synced: boolean;
  dateLabel: string;
  onPress: (id: string) => void;
}

/** Memoised medical-record row used by the patient records screen. */
function MedicalRecordListItemBase({
  id,
  title,
  preview,
  synced,
  dateLabel,
  onPress,
}: MedicalRecordListItemProps) {
  return (
    <TouchableOpacity
      style={styles.recordCard}
      onPress={() => onPress(id)}
      activeOpacity={0.7}
    >
      <View style={styles.recordHeader}>
        <Text style={styles.recordTitle}>{title}</Text>
        <View style={[styles.syncBadge, synced ? styles.syncedBadge : styles.localBadge]}>
          <Text style={[styles.syncBadgeText, synced ? styles.syncedText : styles.localText]}>
            {synced ? '✓✓ Synced' : '✓ Local'}
          </Text>
        </View>
      </View>
      <Text style={styles.recordPreview} numberOfLines={3}>
        {preview}
      </Text>
      <View style={styles.recordFooter}>
        <Text style={styles.recordDate}>{dateLabel}</Text>
        <Text style={styles.recordArrow}>→</Text>
      </View>
    </TouchableOpacity>
  );
}

export const MedicalRecordListItem = React.memo(MedicalRecordListItemBase);

const styles = StyleSheet.create({
  recordCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#12343B',
    shadowOffset: { width: 0, height: 2 },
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
});
