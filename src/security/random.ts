/**
 * Cryptographically secure random bytes.
 *
 * `react-native-get-random-values` (imported at the app entry point and by the
 * auth service) provides `globalThis.crypto.getRandomValues` on native. There is
 * deliberately NO `Math.random` fallback: a predictable salt or encryption key
 * is worse than an explicit failure, so callers get an error instead.
 */

interface CryptoLike {
  getRandomValues?: (array: Uint8Array) => Uint8Array;
}

function getCrypto(): CryptoLike | null {
  if (typeof globalThis === 'undefined') return null;
  const cryptoObj = (globalThis as { crypto?: CryptoLike }).crypto;
  return cryptoObj ?? null;
}

export function randomBytes(length: number): Uint8Array {
  if (!Number.isInteger(length) || length <= 0) {
    throw new Error('randomBytes requires a positive integer length.');
  }

  const cryptoObj = getCrypto();
  if (!cryptoObj || typeof cryptoObj.getRandomValues !== 'function') {
    throw new Error('No cryptographically secure random source is available on this device.');
  }

  const bytes = new Uint8Array(length);
  cryptoObj.getRandomValues(bytes);
  return bytes;
}

export function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

export function randomHex(length: number): string {
  return toHex(randomBytes(length));
}
