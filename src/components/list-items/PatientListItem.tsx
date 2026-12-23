import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Fonts } from '../../../constants/Fonts';

export interface PatientListItemProps {
  id: string;
  displayId?: string;
  name: string;
  onPress: (id: string, name: string) => void;
}

/**
 * Memoised patient row for the doctor search list. Receives only primitive
 * props so React.memo can skip re-rendering rows while the user types.
 */
function PatientListItemBase({ id, displayId, name, onPress }: PatientListItemProps) {
  return (
    <TouchableOpacity
      style={styles.patientCard}
      onPress={() => onPress(id, name)}
      activeOpacity={0.7}
    >
      <View style={styles.patientIndicator} />
      <View style={styles.patientContent}>
        <Text style={styles.patientName}>{name}</Text>
        <Text style={styles.patientId}>Patient ID: {displayId || id}</Text>
      </View>
      <View style={styles.patientArrow}>
        <Text style={styles.arrowText}>→</Text>
      </View>
    </TouchableOpacity>
  );
}

export const PatientListItem = React.memo(PatientListItemBase);

const styles = StyleSheet.create({
  patientCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 20,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#12343B',
    shadowOffset: { width: 0, height: 2 },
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
});
