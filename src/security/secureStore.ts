/**
 * Secure key/value storage for credentials and encryption keys.
 *
 * - Native (Android/iOS): `expo-secure-store`, which is backed by the Android
 *   Keystore (EncryptedSharedPreferences) and the iOS Keychain.
 * - Web: `localStorage`. A browser has no OS keychain we can reach from a
 *   normal web page, so this is a documented limitation: values are readable by
 *   any script running on the same origin (XSS) and by anyone with access to the
 *   browser profile. We still never store a plaintext password there - only a
 *   PBKDF2 salt + hash (see `src/auth/AuthService.ts`), which is not usable to
 *   sign in without the original password.
 *
 * Nothing in this module is allowed to write to PouchDB, AsyncStorage, MMKV or
 * the JS console.
 */

import { Platform } from 'react-native';
import * as ExpoSecureStore from 'expo-secure-store';

const isWeb = Platform.OS === 'web';

function getWebStore(): Storage | null {
  try {
    if (typeof globalThis === 'undefined') return null;
    return (globalThis as { localStorage?: Storage }).localStorage ?? null;
  } catch {
    return null;
  }
}

/** True when material can actually be persisted on this platform. */
function isAvailable(): boolean {
  if (isWeb) return getWebStore() !== null;
  return true;
}

/**
 * Reads a value. Returns `null` when the key does not exist or when the secure
 * store cannot be read (a broken keystore must not crash the whole UI).
 */
function getItem(key: string): string | null {
  if (isWeb) {
    try {
      return getWebStore()?.getItem(key) ?? null;
    } catch {
      return null;
    }
  }

  try {
    return ExpoSecureStore.getItem(key) ?? null;
  } catch {
    return null;
  }
}

/** Writes a value. Throws when it cannot be persisted: failing silently would
 * leave the user believing a password/key was stored when it was not. */
function setItem(key: string, value: string): void {
  if (isWeb) {
    const store = getWebStore();
    if (!store) {
      throw new Error('Secure storage is not available in this browser.');
    }
    store.setItem(key, value);
    return;
  }

  ExpoSecureStore.setItem(key, value);
}

/** Removes a value. */
async function removeItem(key: string): Promise<void> {
  if (isWeb) {
    try {
      getWebStore()?.removeItem(key);
    } catch {
      // Nothing to do: the value is already unreachable.
    }
    return;
  }

  await ExpoSecureStore.deleteItemAsync(key);
}

export const SecureStore = {
  isAvailable,
  getItem,
  setItem,
  removeItem,
};

export default SecureStore;
