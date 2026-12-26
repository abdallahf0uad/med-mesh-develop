import { Fonts } from '../../../constants/Fonts';
import { useRouter } from 'expo-router';
import { ActionIcon } from '../../../components/ActionIcon';
import React, { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, TouchableOpacity, View, ScrollView } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { useDatabase } from '../../context/DatabaseContext';
import { scaleSize, useResponsive } from '../../utils/responsive';
import { validatePassword } from '../../utils/validation';
import { AppRole } from '../../types/profile';

export interface CreatePasswordScreenProps {
  role: AppRole;
}

export default function CreatePasswordScreen({ role }: CreatePasswordScreenProps) {
  const router = useRouter();
  const { signUp } = useAuth();
  const { deviceOwner, repositories, refreshCurrentUser } = useDatabase();
  const { scale } = useResponsive();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const isDoctor = role === 'doctor';
  const subtitle = isDoctor
    ? 'Create a secure password for your doctor account'
    : 'Create a secure password for your account';
  const roleMismatch = isDoctor
    ? 'This device is set up as a patient profile, not a doctor profile.'
    : 'This device is set up as a doctor profile, not a patient profile.';
  const nextRoute = isDoctor ? '/doctor/verification' : '/patient/success';

  const handleCreatePassword = async () => {
    if (saving) return;

    const passwordError = validatePassword(password);
    if (passwordError) {
      setError(passwordError);
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const owner = deviceOwner ?? (await repositories.user.getDeviceUser());
      if (!owner) {
        setError('No profile was found on this device. Please fill in the profile form again.');
        return;
      }
      if (owner.role !== role) {
        setError(roleMismatch);
        return;
      }

      // `signUp` persists the salted PBKDF2 hash through
      // src/auth/AuthService.ts before it opens the session, so navigation
      // below only happens after the credential is actually stored.
      const result = await signUp({ id: owner.id, role }, password);
      if (!result.ok) {
        setError(result.error);
        return;
      }

      await refreshCurrentUser();
      router.push(nextRoute);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the password. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView style={styles.scrollView}>
        {/* Header */}
        <View style={[styles.header, { padding: scaleSize(16, scale) }]}>
          <Text style={styles.title}>Create Password</Text>
          <Text style={styles.subtitle}>{subtitle}</Text>
        </View>

        {/* Password Creation Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Password Setup</Text>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Password *</Text>
            <View style={styles.passwordContainer}>
              <TextInput
                style={styles.passwordInput}
                value={password}
                onChangeText={setPassword}
                placeholder="Enter your password"
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="new-password"
                textContentType="newPassword"
              />
              <TouchableOpacity
                style={styles.passwordToggle}
                onPress={() => setShowPassword(!showPassword)}
              >
                <Text style={styles.passwordToggleText}>
                  {showPassword ? 'Hide' : 'Show'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Confirm Password *</Text>
            <View style={styles.passwordContainer}>
              <TextInput
                style={styles.passwordInput}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                placeholder="Confirm your password"
                secureTextEntry={!showConfirmPassword}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="new-password"
                textContentType="newPassword"
              />
              <TouchableOpacity
                style={styles.passwordToggle}
                onPress={() => setShowConfirmPassword(!showConfirmPassword)}
              >
                <Text style={styles.passwordToggleText}>
                  {showConfirmPassword ? 'Hide' : 'Show'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Password Requirements */}
          <View style={styles.requirementsContainer}>
            <Text style={styles.requirementsTitle}>Password Requirements:</Text>
            <Text style={styles.requirement}>• At least 8 characters long</Text>
            <Text style={styles.requirement}>• Contains at least one letter and one number</Text>
            <Text style={styles.requirement}>• Both passwords must match</Text>
          </View>

          {error && <Text style={styles.errorText}>{error}</Text>}
        </View>

      </ScrollView>

      {/* Button Row — outside ScrollView so taps always register */}
      <View style={styles.buttonRow}>
        <TouchableOpacity
          style={styles.cancelButton}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/onboarding'))}
          disabled={saving}
        >
          <Text style={styles.cancelButtonText}>Back</Text>
          <ActionIcon name="back" size={18} color="#ffffff" style={{ marginLeft: 8 }} />
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.submitButton, saving && styles.submitButtonDisabled]}
          onPress={handleCreatePassword}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <Text style={styles.submitButtonText}>Create Account</Text>
          )}
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F3F9F9',
  },
  scrollView: {
    flex: 1,
  },
  header: {
    alignItems: 'center',
    padding: 24,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#D6E6E8',
    shadowColor: '#12343B',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#12343B',
    fontFamily: Fonts.system,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    textAlign: 'center',
    color: '#5A7378',
    lineHeight: 22,
  },
  section: {
    backgroundColor: '#ffffff',
    margin: 16,
    padding: 24,
    borderRadius: 16,
    shadowColor: '#12343B',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 5,
    borderWidth: 1,
    borderColor: '#D6E6E8',
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 20,
    color: '#12343B',
    fontFamily: Fonts.system,
    paddingBottom: 12,
    borderBottomWidth: 2,
    borderBottomColor: '#D6E6E8',
  },
  inputContainer: {
    flex: 1,
    marginBottom: 20,
  },
  label: {
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 8,
    color: '#12343B',
    fontFamily: Fonts.system,
  },
  passwordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#D6E6E8',
    borderRadius: 12,
    backgroundColor: '#ffffff',
    shadowColor: '#12343B',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
  },
  passwordInput: {
    flex: 1,
    padding: 16,
    fontSize: 16,
    color: '#12343B',
    fontFamily: Fonts.system,
  },
  passwordToggle: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  passwordToggleText: {
    fontSize: 14,
    color: '#0F8B8D',
    fontWeight: '600',
  },
  requirementsContainer: {
    marginTop: 20,
    padding: 16,
    backgroundColor: '#E6F5F5',
    borderRadius: 8,
  },
  requirementsTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#12343B',
    marginBottom: 8,
  },
  requirement: {
    fontSize: 14,
    color: '#5A7378',
    marginBottom: 4,
  },
  errorText: {
    marginTop: 16,
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#FEE2E2',
    color: '#D64545',
    fontSize: 14,
    textAlign: 'center',
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 16,
    margin: 16,
  },
  cancelButton: {
    backgroundColor: '#5A7378',
    flex: 1,
    paddingVertical: 18,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#12343B',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  cancelButtonText: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '700',
    fontFamily: Fonts.system,
    letterSpacing: 0.5,
  },
  submitButton: {
    backgroundColor: '#0F8B8D',
    flex: 1,
    paddingVertical: 18,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: '#0F8B8D',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  submitButtonText: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '700',
    fontFamily: Fonts.system,
    letterSpacing: 0.5,
  },
});
