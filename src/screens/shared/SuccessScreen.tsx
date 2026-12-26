import { Fonts } from '../../../constants/Fonts';
import { useRouter } from 'expo-router';
import { ActionIcon } from '../../../components/ActionIcon';
import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { AppRole } from '../../types/profile';

export interface SuccessScreenProps {
  role: AppRole;
}

export default function SuccessScreen({ role }: SuccessScreenProps) {
  const router = useRouter();
  const isDoctor = role === 'doctor';

  const title = isDoctor ? 'Successfully Created Doctor Profile' : 'Successfully Added Patient';
  const subtitle = isDoctor
    ? 'Your doctor profile has been created successfully. You can now login using the Doctor Login button.'
    : 'Your patient profile has been created successfully. You can now login using the Patient Login button.';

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
          <Text style={styles.successTitle}>{title}</Text>
          <Text style={styles.successSubtitle}>{subtitle}</Text>
        </View>

        {/* Action Buttons */}
        <View style={styles.buttonContainer}>
          <TouchableOpacity
            style={styles.continueButton}
            onPress={handleContinue}
          >
            <ActionIcon name="login" size={18} color="#ffffff" style={{ marginRight: 8 }} />
            <Text style={styles.continueButtonText}>Continue to Login</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.homeButton}
            onPress={handleBackToHome}
          >
            <ActionIcon name="home" size={18} color="#0F8B8D" style={{ marginRight: 8 }} />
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
    backgroundColor: '#16A085',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#16A085',
    shadowOffset: {
      width: 0,
      height: 8,
    },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 10,
  },
  checkmark: {
    fontSize: 48,
    color: '#ffffff',
    fontWeight: 'bold',
  },
  messageContainer: {
    alignItems: 'center',
    marginBottom: 40,
  },
  successTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#12343B',
    textAlign: 'center',
    marginBottom: 16,
    fontFamily: Fonts.system,
    letterSpacing: 0.5,
  },
  successSubtitle: {
    fontSize: 16,
    color: '#5A7378',
    textAlign: 'center',
    lineHeight: 24,
    maxWidth: '90%',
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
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
    backgroundColor: '#ffffff',
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#D6E6E8',
    shadowColor: '#12343B',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  homeButtonText: {
    color: '#5A7378',
    fontSize: 16,
    fontWeight: '600',
    fontFamily: Fonts.system,
  },
});
