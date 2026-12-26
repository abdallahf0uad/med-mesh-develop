import { Fonts } from '../../../constants/Fonts';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { ActionIcon } from '../../../components/ActionIcon';
import { validateBackupPassphrase } from '../../backup/backupCodec';
import {
  createEncryptedBackup,
  restoreEncryptedBackup,
  RestoreBackupResult,
} from '../../backup/backupService';
import { useAuth } from '../../context/AuthContext';
import { useDatabase } from '../../context/DatabaseContext';

const TYPE_LABELS: Record<string, string> = {
  user: 'profiles',
  patient: 'patients',
  medical_record: 'medical records',
  sync_operation: 'sync operations',
};

function formatCounts(counts: Record<string, number>): string {
  const parts = Object.entries(counts)
    .filter(([, count]) => count > 0)
    .map(([type, count]) => `${count} ${TYPE_LABELS[type] ?? type}`);
  return parts.join(', ') || 'no documents';
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

export default function BackupScreen() {
  const router = useRouter();
  const { role } = useAuth();
  const { refreshCurrentUser } = useDatabase();

  const [passphrase, setPassphrase] = useState('');
  const [confirmPassphrase, setConfirmPassphrase] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [backupText, setBackupText] = useState('');
  const [backupSummary, setBackupSummary] = useState<string | null>(null);

  const [restoreText, setRestoreText] = useState('');
  const [restorePassphrase, setRestorePassphrase] = useState('');
  const [restoring, setRestoring] = useState(false);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [restoreSummary, setRestoreSummary] = useState<string | null>(null);

  const goBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace((role === 'doctor' ? '/doctor/dashboard' : '/patient') as never);
    }
  };

  const handleCreateBackup = async () => {
    if (creating) return;
    setCreateError(null);
    setBackupSummary(null);

    const passphraseError = validateBackupPassphrase(passphrase);
    if (passphraseError) {
      setCreateError(passphraseError);
      return;
    }
    if (passphrase !== confirmPassphrase) {
      setCreateError('Passphrases do not match.');
      return;
    }

    setCreating(true);
    try {
      const result = await createEncryptedBackup(passphrase);
      const created = new Date(result.createdAt);
      setBackupText(result.text);
      setBackupSummary(
        `Encrypted ${formatCounts(result.counts)} (${result.documentCount} documents) on ${created.toLocaleString()}.`
      );
      setPassphrase('');
      setConfirmPassphrase('');
    } catch (error) {
      setCreateError(errorMessage(error, 'Could not create backup.'));
    } finally {
      setCreating(false);
    }
  };

  const handleShareBackup = async () => {
    if (!backupText) return;
    setCreateError(null);

    if (Platform.OS === 'web') {
      const g = globalThis as any;
      if (!g.document || !g.Blob || !g.URL?.createObjectURL) {
        setCreateError('File download is not available in this browser. Copy the backup text instead.');
        return;
      }
      const dateStamp = new Date().toISOString().slice(0, 10);
      const blob = new g.Blob([backupText], { type: 'application/json' });
      const url = g.URL.createObjectURL(blob);
      const link = g.document.createElement('a');
      link.href = url;
      link.download = `medmesh-backup-${dateStamp}.json`;
      g.document.body.appendChild(link);
      link.click();
      link.remove();
      g.URL.revokeObjectURL?.(url);
      return;
    }

    try {
      await Share.share({
        title: 'MedMesh Encrypted Backup',
        message: backupText,
      });
    } catch (error) {
      setCreateError(errorMessage(error, 'Could not share backup.'));
    }
  };

  const performRestore = async () => {
    setRestoring(true);
    setRestoreError(null);
    setRestoreSummary(null);
    try {
      const result: RestoreBackupResult = await restoreEncryptedBackup(
        restoreText,
        restorePassphrase
      );
      await refreshCurrentUser();

      const summary = `${result.restored} of ${result.total} documents restored (${formatCounts(result.counts)}).`;
      setRestoreSummary(
        result.failed > 0 ? `${summary} ${result.failed} document(s) could not be restored.` : summary
      );
      setRestoreText('');
      setRestorePassphrase('');

      const details =
        result.failed > 0 && result.errors.length > 0
          ? `\n\n${result.errors.join('\n')}`
          : '';
      Alert.alert(
        result.failed > 0 ? 'Restore Partially Completed' : 'Restore Complete',
        `${summary}${details}`
      );
    } catch (error) {
      setRestoreError(errorMessage(error, 'Could not restore backup.'));
    } finally {
      setRestoring(false);
    }
  };

  const handleRestore = () => {
    if (restoring) return;
    setRestoreError(null);
    setRestoreSummary(null);

    if (!restoreText.trim()) {
      setRestoreError('Paste a backup first.');
      return;
    }
    if (!restorePassphrase) {
      setRestoreError('Enter the backup passphrase.');
      return;
    }

    Alert.alert(
      'Restore Backup',
      'This merges the backup into your local data. Existing records are kept; newer copies of the same document replace older ones.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Restore', onPress: () => void performRestore() },
      ]
    );
  };

  const busy = creating || restoring;

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={goBack} disabled={busy}>
          <ActionIcon name="back" size={20} style={styles.backButtonIcon} />
          <Text style={styles.backButtonText}>Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Backup &amp; Restore</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.infoCard}>
          <Text style={styles.infoTitle}>Encrypted local backup</Text>
          <Text style={styles.infoText}>
            Backups contain your profile, patients and medical records, encrypted on this device
            with AES-256 and an integrity check. Your passphrase is never stored and passwords are
            never included. Without the passphrase the backup cannot be recovered.
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Create Backup</Text>

          <TextInput
            style={styles.input}
            placeholder="Backup passphrase (8+ chars, letter and number)"
            placeholderTextColor="#5A7378"
            secureTextEntry
            value={passphrase}
            onChangeText={(value) => {
              setPassphrase(value);
              if (createError) setCreateError(null);
            }}
            autoCapitalize="none"
            autoCorrect={false}
            editable={!busy}
          />
          <TextInput
            style={styles.input}
            placeholder="Confirm passphrase"
            placeholderTextColor="#5A7378"
            secureTextEntry
            value={confirmPassphrase}
            onChangeText={(value) => {
              setConfirmPassphrase(value);
              if (createError) setCreateError(null);
            }}
            autoCapitalize="none"
            autoCorrect={false}
            editable={!busy}
          />

          <TouchableOpacity
            style={[styles.primaryButton, busy && styles.disabledButton]}
            onPress={handleCreateBackup}
            disabled={busy}
          >
            {creating ? (
              <ActivityIndicator color="#ffffff" size="small" />
            ) : (
              <Text style={styles.primaryButtonText}>Create Encrypted Backup</Text>
            )}
          </TouchableOpacity>

          {createError ? <Text style={styles.errorText}>{createError}</Text> : null}
          {backupSummary ? <Text style={styles.successText}>{backupSummary}</Text> : null}

          {backupText ? (
            <>
              <TextInput
                style={[styles.textArea, styles.backupOutput]}
                value={backupText}
                multiline
                editable={false}
                selectTextOnFocus
              />
              <TouchableOpacity
                style={styles.secondaryButton}
                onPress={handleShareBackup}
                disabled={busy}
              >
                <Text style={styles.secondaryButtonText}>
                  {Platform.OS === 'web' ? 'Download Backup File' : 'Share Backup'}
                </Text>
              </TouchableOpacity>
            </>
          ) : null}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Restore Backup</Text>
          <Text style={styles.sectionText}>
            Paste an encrypted MedMesh backup below. Restoring merges it with the data already on
            this device.
          </Text>

          <TextInput
            style={[styles.textArea, styles.pasteInput]}
            placeholder="Paste backup text here..."
            placeholderTextColor="#5A7378"
            value={restoreText}
            onChangeText={(value) => {
              setRestoreText(value);
              if (restoreError) setRestoreError(null);
            }}
            multiline
            autoCapitalize="none"
            autoCorrect={false}
            editable={!busy}
          />
          <TextInput
            style={styles.input}
            placeholder="Backup passphrase"
            placeholderTextColor="#5A7378"
            secureTextEntry
            value={restorePassphrase}
            onChangeText={(value) => {
              setRestorePassphrase(value);
              if (restoreError) setRestoreError(null);
            }}
            autoCapitalize="none"
            autoCorrect={false}
            editable={!busy}
          />

          <TouchableOpacity
            style={[styles.primaryButton, busy && styles.disabledButton]}
            onPress={handleRestore}
            disabled={busy}
          >
            {restoring ? (
              <ActivityIndicator color="#ffffff" size="small" />
            ) : (
              <Text style={styles.primaryButtonText}>Restore Backup</Text>
            )}
          </TouchableOpacity>

          {restoreError ? <Text style={styles.errorText}>{restoreError}</Text> : null}
          {restoreSummary ? <Text style={styles.successText}>{restoreSummary}</Text> : null}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F3F9F9',
  },
  header: {
    backgroundColor: '#ffffff',
    paddingTop: 16,
    paddingBottom: 16,
    paddingHorizontal: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#D6E6E8',
  },
  backButton: {
    minWidth: 80,
    paddingVertical: 4,
    flexDirection: 'row',
    alignItems: 'center',
  },
  backButtonIcon: {
    marginRight: 6,
  },
  backButtonText: {
    color: '#0F8B8D',
    fontSize: 15,
    fontWeight: '600',
    fontFamily: Fonts.system,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#12343B',
    fontFamily: Fonts.system,
  },
  headerSpacer: {
    minWidth: 80,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  infoCard: {
    backgroundColor: '#E6F4F4',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#B9DCDD',
    marginBottom: 16,
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#12343B',
    fontFamily: Fonts.system,
    marginBottom: 6,
  },
  infoText: {
    fontSize: 14,
    lineHeight: 20,
    color: '#12343B',
    fontFamily: Fonts.system,
  },
  section: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#D6E6E8',
    shadowColor: '#12343B',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#12343B',
    fontFamily: Fonts.system,
    marginBottom: 12,
  },
  sectionText: {
    fontSize: 14,
    lineHeight: 20,
    color: '#5A7378',
    fontFamily: Fonts.system,
    marginBottom: 12,
  },
  input: {
    borderWidth: 1,
    borderColor: '#D6E6E8',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: '#12343B',
    backgroundColor: '#F3F9F9',
    fontFamily: Fonts.system,
    marginBottom: 12,
  },
  textArea: {
    borderWidth: 1,
    borderColor: '#D6E6E8',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 13,
    color: '#12343B',
    backgroundColor: '#F3F9F9',
    fontFamily: Fonts.system,
    minHeight: 120,
    textAlignVertical: 'top',
    marginBottom: 12,
  },
  backupOutput: {
    minHeight: 140,
    color: '#12343B',
  },
  pasteInput: {
    minHeight: 140,
  },
  primaryButton: {
    minHeight: 48,
    backgroundColor: '#0F8B8D',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  primaryButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '600',
    fontFamily: Fonts.system,
  },
  secondaryButton: {
    minHeight: 46,
    backgroundColor: '#ffffff',
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#0F8B8D',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButtonText: {
    color: '#0F8B8D',
    fontSize: 15,
    fontWeight: '600',
    fontFamily: Fonts.system,
  },
  disabledButton: {
    opacity: 0.6,
  },
  errorText: {
    color: '#D64545',
    fontSize: 13,
    fontFamily: Fonts.system,
    marginTop: 10,
    textAlign: 'center',
  },
  successText: {
    color: '#16A085',
    fontSize: 13,
    fontFamily: Fonts.system,
    marginTop: 10,
    marginBottom: 10,
    textAlign: 'center',
  },
});
