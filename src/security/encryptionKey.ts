/**
 * The device's data-encryption key.
 *
 * The key is 32 random bytes generated on first use and held in
 * `expo-secure-store` (Android Keystore / iOS Keychain). It never touches
 * PouchDB, AsyncStorage, logs or navigation state.
 *
 * Fail-closed rules:
 *  - generation throws when no secure RNG is available;
 *  - encryption throws when the key cannot be stored;
 *  - decryption throws when no key exists (it never invents a new one, which
 *    would silently destroy the ability to read existing records).
 */
import { SecureStore } from './secureStore';
import { randomHex } from './random';

const KEY_NAME = 'medmesh.encryption.key.v2';
const KEY_HEX_PATTERN = /^[0-9a-f]{64}$/i;

let cachedKey: string | null = null;

/** Returns the key already present in memory/secure storage, or null. */
export function getEncryptionKeySync(): string | null {
  if (cachedKey) return cachedKey;

  const stored = SecureStore.getItem(KEY_NAME);
  if (stored && KEY_HEX_PATTERN.test(stored)) {
    cachedKey = stored.toLowerCase();
    return cachedKey;
  }

  return null;
}

/**
 * Returns the device key, generating and persisting it on first use.
 * Throws when the key cannot be created or stored.
 */
export async function getOrCreateEncryptionKey(): Promise<string> {
  const existing = getEncryptionKeySync();
  if (existing) return existing;

  if (!SecureStore.isAvailable()) {
    throw new Error('Secure storage is not available, so medical records cannot be encrypted.');
  }

  const key = randomHex(32);
  SecureStore.setItem(KEY_NAME, key);
  cachedKey = key;
  return key;
}

/** Removes the device key (used when all local data is wiped). */
export async function clearEncryptionKey(): Promise<void> {
  cachedKey = null;
  await SecureStore.removeItem(KEY_NAME);
}
