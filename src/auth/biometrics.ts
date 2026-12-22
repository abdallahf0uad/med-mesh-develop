/**
 * Optional biometric unlock (fingerprint / Face ID).
 *
 * Password unlock always remains available, so every failure here simply
 * returns false and the lock screen falls back to the password prompt.
 */
import { Platform } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';

export async function isBiometricUnlockAvailable(): Promise<boolean> {
  if (Platform.OS === 'web') return false;

  try {
    const hasHardware = await LocalAuthentication.hasHardwareAsync();
    if (!hasHardware) return false;
    return await LocalAuthentication.isEnrolledAsync();
  } catch {
    return false;
  }
}

export async function authenticateWithBiometrics(): Promise<boolean> {
  if (Platform.OS === 'web') return false;

  try {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: 'Unlock MedMesh',
      cancelLabel: 'Use password',
      disableDeviceFallback: true,
    });
    return result.success === true;
  } catch {
    return false;
  }
}
