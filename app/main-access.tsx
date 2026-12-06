import { Fonts } from '../constants/Fonts';
import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import PasswordPrompt from '../components/PasswordPrompt';
import { AuthRole, useAuth } from '../src/context/AuthContext';
import { useDatabase } from '../src/context/DatabaseContext';
import { scaleSize, useResponsive } from '../src/utils/responsive';

const roleLabel = (role: AuthRole) => (role === 'doctor' ? 'doctor' : 'patient');
const homeFor = (role: AuthRole) => (role === 'doctor' ? '/doctor/dashboard' : '/patient');
const createPasswordFor = (role: AuthRole) =>
  role === 'doctor' ? '/doctor/create-password' : '/patient/create-password';

export default function MainAccessScreen() {
  const router = useRouter();
  const { deviceOwner, isInitialized } = useDatabase();
  const { signIn, hasCredential, isAuthenticated, role } = useAuth();

  const [promptVisible, setPromptVisible] = useState(false);
  const [requestedRole, setRequestedRole] = useState<AuthRole>('doctor');

  const { scale } = useResponsive();

  const openAccess = (targetRole: AuthRole) => {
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
    // No password yet: send the owner through create-password rather than
    // letting the first typed string become the device password.
    if (!hasCredential(deviceOwner.id)) {
      router.push(createPasswordFor(deviceOwner.role));
      return;
    }

    setRequestedRole(targetRole);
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
    router.push(homeFor(deviceOwner.role));
    return null;
  };

  const handlePasswordCancel = () => {
    setPromptVisible(false);
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
      <PasswordPrompt
        visible={promptVisible}
        onClose={handlePasswordCancel}
        onSubmit={handlePasswordSubmit}
        title={`${roleLabel(requestedRole)} Access`}
        subtitle={`Enter your ${roleLabel(requestedRole)} password to continue`}
        submitLabel="Continue"
      />
      <View style={[styles.mainScreen, { width: '85%', maxWidth: scaleSize(400, scale), padding: scaleSize(24, scale) }]}>
        {/* Logo/Icon Section */}
        <View style={styles.logoContainer}>
          <View style={[styles.logoIcon, { width: scaleSize(80, scale), height: scaleSize(80, scale), borderRadius: scaleSize(40, scale) }]}>
            <Image
              source={require('../assets/images/logo.png')}
              style={styles.logoImage}
              contentFit="contain"
            />
          </View>
        </View>

        {/* App Name and Tagline */}
        <View style={styles.brandContainer}>
          <Text style={styles.appName}>MedMesh</Text>
          <Text style={styles.tagline}>Secure Medical Records</Text>
        </View>

        {/* Access Buttons */}
        <View style={styles.buttonContainer}>
          <TouchableOpacity
            style={styles.accessButton}
            onPress={() => openAccess('doctor')}
            activeOpacity={0.7}
          >
            <Text style={styles.accessButtonText}>Doctor</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.accessButton}
            onPress={() => openAccess('patient')}
            activeOpacity={0.7}
          >
            <Text style={styles.accessButtonText}>Patient</Text>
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
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  mainScreen: {
    width: '85%',
    maxWidth: 400,
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 40,
    alignItems: 'center',
    shadowColor: '#12343B',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 8,
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: 30,
  },
  logoIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#F3F9F9',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#12343B',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  logoImage: {
    width: 50,
    height: 50,
  },
  brandContainer: {
    alignItems: 'center',
    marginBottom: 20,
  },
  appName: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#12343B',
    fontFamily: Fonts.system,
    marginBottom: 8,
    letterSpacing: 0.5,
  },
  tagline: {
    fontSize: 16,
    color: '#5A7378',
    fontFamily: Fonts.system,
    textAlign: 'center',
    letterSpacing: 0.3,
  },
  buttonContainer: {
    width: '100%',
    gap: 16,
  },
  accessButton: {
    backgroundColor: '#0F8B8D',
    paddingVertical: 18,
    paddingHorizontal: 32,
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
  accessButtonText: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '700',
    fontFamily: Fonts.system,
    letterSpacing: 0.5,
  },
});
