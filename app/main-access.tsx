import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View, Image } from 'react-native';
import { useRouter } from 'expo-router';
import PasswordPrompt from '../components/PasswordPrompt';

export default function MainAccessScreen() {
  const router = useRouter();
  const [promptVisible, setPromptVisible] = useState(false);
  const [targetRoute, setTargetRoute] = useState('');
  const [accessType, setAccessType] = useState('');

  const handleDoctorAccess = () => {
    setTargetRoute('/doctor/dashboard');
    setAccessType('Doctor');
    setPromptVisible(true);
  };

  const handlePatientAccess = () => {
    setTargetRoute('/patient');
    setAccessType('Patient');
    setPromptVisible(true);
  };

  const handlePasswordSubmit = () => {
    setPromptVisible(false);
    if (targetRoute === '/doctor/dashboard') {
      router.push('/doctor/dashboard');
    } else if (targetRoute === '/patient') {
      router.push('/patient');
    }
  };

  const handlePasswordCancel = () => {
    setPromptVisible(false);
    setTargetRoute('');
    setAccessType('');
  };

  return (
    <View style={styles.container}>
      <PasswordPrompt
        visible={promptVisible}
        onClose={handlePasswordCancel}
        onSubmit={handlePasswordSubmit}
        title={`${accessType} Access`}
        subtitle={`Enter your ${accessType.toLowerCase()} password to continue`}
      />
      <View style={styles.mainScreen}>
        {/* Logo/Icon Section */}
        <View style={styles.logoContainer}>
          <View style={styles.logoIcon}>
            <Image
              source={require('../assets/images/logo.png')}
              style={styles.logoImage}
              resizeMode="contain"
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
            onPress={handleDoctorAccess}
            activeOpacity={0.7}
          >
            <Text style={styles.accessButtonText}>Doctor</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.accessButton}
            onPress={handlePatientAccess}
            activeOpacity={0.7}
          >
            <Text style={styles.accessButtonText}>Patient</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f7fa',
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
    shadowColor: '#000000',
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
    backgroundColor: '#f0f4f8',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000000',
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
    color: '#1e293b',
    fontFamily: 'Arial, sans-serif',
    marginBottom: 8,
    letterSpacing: 0.5,
  },
  tagline: {
    fontSize: 16,
    color: '#64748b',
    fontFamily: 'Arial, sans-serif',
    textAlign: 'center',
    letterSpacing: 0.3,
  },
  buttonContainer: {
    width: '100%',
    gap: 16,
  },
  accessButton: {
    backgroundColor: '#3b82f6',
    paddingVertical: 18,
    paddingHorizontal: 32,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: '#3b82f6',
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
    fontFamily: 'Arial, sans-serif',
    letterSpacing: 0.5,
  },
});
