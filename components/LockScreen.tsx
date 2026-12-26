import { Fonts } from '../constants/Fonts';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { ActionIcon } from './ActionIcon';
import { isBiometricUnlockAvailable } from '../src/auth/biometrics';
import { useAuth } from '../src/context/AuthContext';

/**
 * Full-screen lock shown over the app when a restored or backgrounded session
 * needs to be unlocked again. Password is always accepted; biometrics are
 * offered when the device has enrolled hardware.
 */
export default function LockScreen() {
  const router = useRouter();
  const { role, unlock, unlockWithBiometrics, signOut } = useAuth();
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [biometricBusy, setBiometricBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    isBiometricUnlockAvailable().then((available) => {
      if (!cancelled) setBiometricAvailable(available);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Block Android hardware back so it cannot dismiss the lock screen.
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => subscription.remove();
  }, []);

  const handleUnlock = async () => {
    if (submitting) return;
    if (!password) {
      setError('Password cannot be empty.');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const message = await unlock(password);
      if (message) {
        setError(message);
        return;
      }
      setPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not unlock. Try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleBiometricUnlock = async () => {
    if (biometricBusy || submitting) return;
    setError(null);
    setBiometricBusy(true);
    try {
      const ok = await unlockWithBiometrics();
      if (!ok) {
        setError('Biometric unlock was not completed. Use your password.');
      }
    } finally {
      setBiometricBusy(false);
    }
  };

  const handleSignOut = () => {
    signOut();
    router.replace('/onboarding');
  };

  const busy = submitting || biometricBusy;
  const roleLabel = role === 'doctor' ? 'Doctor' : 'Patient';

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.card}>
          <View style={styles.logoBubble}>
            <Image
              source={require('../assets/images/logo.png')}
              style={styles.logo}
              contentFit="contain"
            />
          </View>

          <Text style={styles.title}>MedMesh Locked</Text>
          <Text style={styles.subtitle}>
            {roleLabel} session — enter your password to continue
          </Text>

          <TextInput
            style={styles.input}
            placeholder="Password"
            placeholderTextColor="#5A7378"
            secureTextEntry
            value={password}
            onChangeText={(value) => {
              setPassword(value);
              if (error) setError(null);
            }}
            autoComplete="off"
            autoCorrect={false}
            autoCapitalize="none"
            editable={!busy}
            onSubmitEditing={handleUnlock}
          />

          {error && <Text style={styles.error}>{error}</Text>}

          <TouchableOpacity
            style={[styles.unlockButton, busy && styles.disabledButton]}
            onPress={handleUnlock}
            disabled={busy}
          >
            {submitting ? (
              <ActivityIndicator color="#ffffff" size="small" />
            ) : (
              <>
                <ActionIcon name="unlock" size={18} color="#ffffff" style={styles.buttonIcon} />
                <Text style={styles.unlockButtonText}>Unlock</Text>
              </>
            )}
          </TouchableOpacity>

          {biometricAvailable && (
            <TouchableOpacity
              style={[styles.biometricButton, busy && styles.disabledButton]}
              onPress={handleBiometricUnlock}
              disabled={busy}
            >
              {biometricBusy ? (
                <ActivityIndicator color="#0F8B8D" size="small" />
              ) : (
                <Text style={styles.biometricButtonText}>Unlock with Biometrics</Text>
              )}
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={styles.signOutButton}
            onPress={handleSignOut}
            disabled={busy}
          >
            <ActionIcon name="logout" size={16} color="#5A7378" style={styles.buttonIcon} />
            <Text style={styles.signOutButtonText}>Sign out</Text>
          </TouchableOpacity>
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
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#D6E6E8',
    shadowColor: '#12343B',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 8,
  },
  logoBubble: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#F3F9F9',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 18,
  },
  logo: {
    width: 44,
    height: 44,
  },
  title: {
    fontSize: 26,
    fontWeight: 'bold',
    color: '#12343B',
    fontFamily: Fonts.system,
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 15,
    color: '#5A7378',
    fontFamily: Fonts.system,
    textAlign: 'center',
    marginBottom: 20,
  },
  input: {
    width: '100%',
    borderWidth: 1,
    borderColor: '#D6E6E8',
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    color: '#12343B',
    fontFamily: Fonts.system,
    backgroundColor: '#F3F9F9',
    marginBottom: 12,
  },
  error: {
    color: '#D64545',
    fontSize: 13,
    textAlign: 'center',
    marginBottom: 12,
    fontFamily: Fonts.system,
  },
  unlockButton: {
    width: '100%',
    minHeight: 50,
    backgroundColor: '#0F8B8D',
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  unlockButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
    fontFamily: Fonts.system,
  },
  biometricButton: {
    width: '100%',
    minHeight: 50,
    backgroundColor: '#ffffff',
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#0F8B8D',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
  },
  biometricButtonText: {
    color: '#0F8B8D',
    fontSize: 15,
    fontWeight: '600',
    fontFamily: Fonts.system,
  },
  disabledButton: {
    opacity: 0.6,
  },
  signOutButton: {
    marginTop: 18,
    paddingVertical: 10,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonIcon: {
    marginRight: 8,
  },
  signOutButtonText: {
    color: '#5A7378',
    fontSize: 15,
    fontWeight: '600',
    fontFamily: Fonts.system,
    textDecorationLine: 'underline',
  },
});
