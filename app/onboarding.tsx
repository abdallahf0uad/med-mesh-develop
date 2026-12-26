import { Fonts } from '../constants/Fonts';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Image } from 'expo-image';
import { ActionIcon } from '../components/ActionIcon';
import PasswordPrompt from '../components/PasswordPrompt';
import { AuthRole, useAuth } from '../src/context/AuthContext';
import { useDatabase } from '../src/context/DatabaseContext';
import { scaleSize, useResponsive } from '../src/utils/responsive';

const roleLabel = (role: AuthRole) => (role === 'doctor' ? 'doctor' : 'patient');
const homeFor = (role: AuthRole) => (role === 'doctor' ? '/doctor/dashboard' : '/patient');
const createPasswordFor = (role: AuthRole) =>
  role === 'doctor' ? '/doctor/create-password' : '/patient/create-password';

export default function Onboarding() {
  const router = useRouter();
  const { deviceOwner, isDeviceSetup, isInitialized } = useDatabase();
  const { signIn, hasCredential, beginSetup, cancelSetup, isAuthenticated, role } = useAuth();

  const [promptVisible, setPromptVisible] = useState(false);
  const [promptMode, setPromptMode] = useState<'login' | 'sync'>('login');

  const { scale } = useResponsive();

  // Coming back here always abandons a half-finished sign-up, so the route
  // guard stops allowing the profile-creation screens.
  useEffect(() => {
    cancelSetup();
  }, [cancelSetup]);

  const startSignup = (targetRole: AuthRole) => {
    if (!isInitialized) {
      Alert.alert('Please Wait', 'The app is still starting. Try again in a moment.');
      return;
    }
    if (isDeviceSetup) {
      Alert.alert(
        'Profile Already Exists',
        'This device already has a profile. Sign in with your password instead.'
      );
      return;
    }

    beginSetup(targetRole);
    router.push(targetRole === 'doctor' ? '/doctor/add-profile' : '/patient/add-patient');
  };

  const openLogin = (targetRole: AuthRole) => {
    if (!isInitialized) {
      Alert.alert('Please Wait', 'The app is still starting. Try again in a moment.');
      return;
    }
    if (!deviceOwner) {
      Alert.alert('No Profile Found', 'This device has no profile yet. Please sign up first.');
      return;
    }
    if (deviceOwner.role !== targetRole) {
      Alert.alert(
        'Wrong Profile Type',
        `This device is set up as a ${roleLabel(deviceOwner.role)} profile. ` +
          `Use the ${roleLabel(deviceOwner.role)} login instead.`
      );
      return;
    }
    if (isAuthenticated && role === targetRole) {
      router.push(homeFor(targetRole));
      return;
    }
    // No password yet: make the owner create one instead of letting the first
    // typed string become the password implicitly.
    if (!hasCredential(deviceOwner.id)) {
      router.push(createPasswordFor(deviceOwner.role));
      return;
    }

    setPromptMode('login');
    setPromptVisible(true);
  };

  const openSync = () => {
    if (!isInitialized) {
      Alert.alert('Please Wait', 'The app is still starting. Try again in a moment.');
      return;
    }
    if (!deviceOwner) {
      Alert.alert('No Profile Found', 'This device has no profile yet. Please sign up first.');
      return;
    }
    if (!hasCredential(deviceOwner.id)) {
      router.push(createPasswordFor(deviceOwner.role));
      return;
    }
    if (isAuthenticated) {
      router.push('/sync');
      return;
    }

    setPromptMode('sync');
    setPromptVisible(true);
  };

  const handlePasswordSubmit = async (password: string): Promise<string | null> => {
    if (!deviceOwner) {
      return 'No profile exists on this device.';
    }

    const result = await signIn(
      { id: deviceOwner.id, role: deviceOwner.role },
      password
    );
    if (!result.ok) {
      return result.error;
    }

    setPromptVisible(false);

    if (promptMode === 'sync') {
      router.push('/sync');
      return null;
    }

    router.push(homeFor(deviceOwner.role));
    return null;
  };

  const promptSubtitle =
    promptMode === 'sync'
      ? 'Enter your password to sync with another device'
      : 'Enter your password to continue';

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
      <PasswordPrompt
        visible={promptVisible}
        onClose={() => setPromptVisible(false)}
        onSubmit={handlePasswordSubmit}
        title={promptMode === 'sync' ? 'Confirm Password' : 'Sign In'}
        subtitle={promptSubtitle}
        submitLabel={promptMode === 'sync' ? 'Continue' : 'Sign In'}
      />
      <View style={[styles.mainScreen, { margin: scaleSize(24, scale), padding: scaleSize(24, scale) }]}>
        {/* Logo Section */}
        <View style={styles.logoContainer}>
          <View style={[styles.logoBubble, { width: scaleSize(80, scale), height: scaleSize(80, scale), borderRadius: scaleSize(40, scale) }]}>
            <Image
              source={require('../assets/images/logo.png')}
              style={styles.logo}
              contentFit="contain"
            />
          </View>
        </View>

        {/* Welcome Section */}
        <View style={styles.welcomeContainer}>
          <Text style={styles.welcomeText}>MedMesh</Text>
          <Text style={styles.subtitle}>
            Secure Medical Records
          </Text>
        </View>

        {/* User Type Selection */}
        <View style={styles.buttonContainer}>
          <TouchableOpacity
            style={styles.doctorButton}
            onPress={() => startSignup('doctor')}
          >
            <Text style={styles.buttonText}>Sign up Doctor Profile</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.patientButton}
            onPress={() => startSignup('patient')}
          >
            <Text style={styles.buttonText}>Sign up Patient Profile</Text>
          </TouchableOpacity>

          <Text style={styles.loginText}>Already have a profile?</Text>
          <TouchableOpacity
            style={styles.loginButton}
            onPress={() => openLogin('doctor')}
          >
            <ActionIcon name="login" size={18} />
            <Text style={styles.loginButtonText}>Doctor Login</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.loginButton}
            onPress={() => openLogin('patient')}
          >
            <ActionIcon name="login" size={18} />
            <Text style={styles.loginButtonText}>Patient Login</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.syncButton}
            onPress={openSync}
          >
            <Text style={styles.loginButtonText}>Sync Devices</Text>
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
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
  },
  mainScreen: {
    flex: 1,
    margin: 40,
    borderRadius: 20,
    backgroundColor: '#ffffff',
    shadowColor: '#12343B',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 8,
    padding: 40,
    justifyContent: 'center',
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: 30,
  },
  logoBubble: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#F3F9F9',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#12343B',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  logo: {
    width: 50,
    height: 50,
  },
  welcomeContainer: {
    alignItems: 'center',
    marginBottom: 30,
  },
  welcomeText: {
    fontSize: 32,
    fontWeight: 'bold',
    marginBottom: 8,
    color: '#12343B',
    textAlign: 'center',
    letterSpacing: 0.5,
    fontFamily: Fonts.system,
  },
  subtitle: {
    fontSize: 16,
    textAlign: 'center',
    color: '#5A7378',
    lineHeight: 22,
    maxWidth: '100%',
    letterSpacing: 0.2,
    fontFamily: Fonts.system,
  },
  buttonContainer: {
    width: '100%',
    gap: 16,
  },
  instructionText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#12343B',
    textAlign: 'center',
    marginBottom: 16,
    fontFamily: Fonts.system,
  },
  doctorButton: {
    backgroundColor: '#0F8B8D',
    paddingVertical: 18,
    paddingHorizontal: 32,
    borderRadius: 10,
    alignItems: 'center',
  },
  patientButton: {
    backgroundColor: '#0F8B8D',
    paddingVertical: 18,
    paddingHorizontal: 32,
    borderRadius: 10,
    alignItems: 'center',
  },
  buttonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
    fontFamily: Fonts.system,
  },
  loginText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#5A7378',
    textAlign: 'center',
    marginTop: 24,
    marginBottom: 12,
    fontFamily: Fonts.system,
  },
  loginButton: {
    backgroundColor: '#ffffff',
    paddingVertical: 14,
    paddingHorizontal: 32,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    alignSelf: 'stretch',
    marginBottom: 8,
    borderWidth: 2,
    borderColor: '#0F8B8D',
  },
  loginButtonText: {
    color: '#0F8B8D',
    fontSize: 15,
    fontWeight: '600',
    fontFamily: Fonts.system,
  },
  syncButton: {
    backgroundColor: '#F3F9F9',
    paddingVertical: 14,
    paddingHorizontal: 32,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#D6E6E8',
  },
});