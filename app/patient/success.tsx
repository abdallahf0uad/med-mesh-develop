import { Fonts } from '../../constants/Fonts';
import { useRouter } from 'expo-router';
import React from 'react';
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

export default function PatientSuccessScreen() {
  const router = useRouter();

  const handleContinue = () => {
    router.push('/onboarding');
  };

  const handleBackToHome = () => {
    router.push('/onboarding');
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}>
      <View style={styles.mainScreen}>
        {/* Success Icon */}
        <View style={styles.iconContainer}>
          <View style={styles.successCircle}>
            <Text style={styles.checkmark}>✓</Text>
          </View>
        </View>

        {/* Success Message */}
        <View style={styles.messageContainer}>
          <Text style={styles.successTitle}>Successfully Added Patient</Text>
          <Text style={styles.successSubtitle}>
            Your patient profile has been created successfully. You can now login using the Patient Login button.
          </Text>
        </View>

        {/* Action Buttons */}
        <View style={styles.buttonContainer}>
          <TouchableOpacity
            style={styles.continueButton}
            onPress={handleContinue}
          >
            <Text style={styles.continueButtonText}>Continue to Login</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.homeButton}
            onPress={handleBackToHome}
          >
            <Text style={styles.homeButtonText}>Back to Home</Text>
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
    alignItems: 'center',
  },
  iconContainer: {
    alignItems: 'center',
    marginBottom: 40,
  },
  successCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#0F8B8D',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#0F8B8D',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
  },
  checkmark: {
    fontSize: 48,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  messageContainer: {
    alignItems: 'center',
    marginBottom: 40,
  },
  successTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 16,
    color: '#12343B',
    textAlign: 'center',
    letterSpacing: 0.5,
    fontFamily: Fonts.system,
  },
  successSubtitle: {
    fontSize: 16,
    textAlign: 'center',
    color: '#5A7378',
    lineHeight: 24,
    maxWidth: '100%',
    letterSpacing: 0.2,
    fontFamily: Fonts.system,
  },
  buttonContainer: {
    width: '100%',
    gap: 16,
  },
  continueButton: {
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
  continueButtonText: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '700',
    fontFamily: Fonts.system,
    letterSpacing: 0.5,
  },
  homeButton: {
    backgroundColor: 'transparent',
    paddingVertical: 18,
    paddingHorizontal: 32,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#D6E6E8',
  },
  homeButtonText: {
    color: '#5A7378',
    fontSize: 16,
    fontWeight: '600',
    fontFamily: Fonts.system,
  },
});
