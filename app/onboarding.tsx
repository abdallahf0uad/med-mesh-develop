import { Fonts } from '../constants/Fonts';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import PasswordPrompt from '../components/PasswordPrompt';

export default function Onboarding() {
  const router = useRouter();
  const [promptVisible, setPromptVisible] = useState(false);
  const [targetRoute, setTargetRoute] = useState('');

  const handleNavigation = (route: string) => {
    setTargetRoute(route);
    setPromptVisible(true);
  };

  const handlePasswordSubmit = () => {
    setPromptVisible(false);
    router.push(targetRoute as any);
  };

  return (
    <View style={styles.container}>
      <PasswordPrompt
        visible={promptVisible}
        onClose={() => setPromptVisible(false)}
        onSubmit={handlePasswordSubmit}
      />
      <View style={styles.mainScreen}>
        {/* Logo Section */}
        <View style={styles.logoContainer}>
          <View style={styles.logoBubble}>
            <Image
              source={require('../assets/images/logo.png')}
              style={styles.logo}
              resizeMode="contain"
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
            onPress={() => router.push('/doctor/add-profile')}
          >
            <Text style={styles.buttonText}>Sign up Doctor Profile</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.patientButton}
            onPress={() => router.push('/patient/add-patient')}
          >
            <Text style={styles.buttonText}>Sign up Patient Profile</Text>
          </TouchableOpacity>

          <Text style={styles.loginText}>Already have a profile?</Text>
          <TouchableOpacity
            style={styles.loginButton}
            onPress={() => handleNavigation('/doctor/dashboard')}
          >
            <Text style={styles.loginButtonText}>Doctor Login</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.loginButton}
            onPress={() => handleNavigation('/patient')}
          >
            <Text style={styles.loginButtonText}>Patient Login</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.syncButton}
            onPress={() => handleNavigation('/sync')}
          >
            <Text style={styles.loginButtonText}>Sync Devices</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F3F9F9',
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
    alignItems: 'center',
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