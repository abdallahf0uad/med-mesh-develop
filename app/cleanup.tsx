import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { DatabaseService as PouchDatabaseService } from '../src/database/services/PouchDatabaseService';
import { PatientDocument } from '../src/database/types/pouchdb';

export default function TestCleanup() {
  const [status, setStatus] = useState('Cleaning up...');
  const [deleted, setDeleted] = useState(0);

  useEffect(() => {
    if (!__DEV__ && process.env.EXPO_PUBLIC_E2E !== '1') {
      setStatus('Cleanup disabled in production');
      return;
    }

    (async () => {
      try {
        // Use the PouchDB singleton directly — same instance the app uses
        const pouch = PouchDatabaseService.getInstance();
        await pouch.initialize();

        const patients = await pouch.findDocuments<PatientDocument>({ type: 'patient' });
        let count = 0;
        for (const patient of patients) {
          try {
            await pouch.deleteDocument(patient._id);
            count++;
          } catch (_) {
            // Skip if delete fails
          }
        }
        setDeleted(count);
        setStatus('Cleanup complete');
      } catch (err) {
        setStatus(`Cleanup failed: ${err instanceof Error ? err.message : String(err)}`);
      }
    })();
  }, []);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Test Cleanup</Text>
      <Text style={styles.status}>{status}</Text>
      <Text style={styles.count}>Deleted {deleted} patients</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F3F9F9' },
  title: { fontSize: 24, fontWeight: 'bold', marginBottom: 16, color: '#12343B' },
  status: { fontSize: 18, color: '#16A085', marginBottom: 8 },
  count: { fontSize: 16, color: '#5A7378' },
});
