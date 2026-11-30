/**
 * Minimal key/value store for authentication material.
 *
 * - Native: a dedicated MMKV instance (`medmesh-auth`), kept separate from the
 *   document store so clearing records never wipes credentials.
 * - Web: `localStorage`.
 *
 * Credentials are only ever written as PBKDF2 hashes (see `credentials.ts`),
 * never as plaintext.
 */

import { Platform } from 'react-native';

interface KeyValueStore {
  getString(key: string): string | undefined;
  set(key: string, value: string): void;
  delete(key: string): void;
}

let nativeStore: KeyValueStore | null | undefined;

function getNativeStore(): KeyValueStore | null {
  if (Platform.OS === 'web') {
    return null;
  }

  if (nativeStore !== undefined) {
    return nativeStore;
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mmkvModule = require('react-native-mmkv');
    const MMKV = mmkvModule?.MMKV;
    nativeStore = MMKV ? new MMKV({ id: 'medmesh-auth' }) : null;
  } catch {
    nativeStore = null;
  }

  return nativeStore ?? null;
}

function getWebStore(): Storage | null {
  try {
    if (typeof globalThis === 'undefined') return null;
    return (globalThis as { localStorage?: Storage }).localStorage ?? null;
  } catch {
    return null;
  }
}

function isAvailable(): boolean {
  return getNativeStore() !== null || getWebStore() !== null;
}

function getItem(key: string): string | null {
  const native = getNativeStore();
  if (native) {
    return native.getString(key) ?? null;
  }

  return getWebStore()?.getItem(key) ?? null;
}

function setItem(key: string, value: string): void {
  const native = getNativeStore();
  if (native) {
    native.set(key, value);
    return;
  }

  getWebStore()?.setItem(key, value);
}

function removeItem(key: string): void {
  const native = getNativeStore();
  if (native) {
    native.delete(key);
    return;
  }

  getWebStore()?.removeItem(key);
}

export const SecureStore = {
  isAvailable,
  getItem,
  setItem,
  removeItem,
};

export default SecureStore;
