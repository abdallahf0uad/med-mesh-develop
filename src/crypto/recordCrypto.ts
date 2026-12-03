/**
 * Encryption for immutable medical records.
 *
 * AES-256-CBC provides confidentiality; an encrypt-then-MAC HMAC-SHA256 over
 * the version, IV and ciphertext provides integrity. Both keys are derived from
 * a single 256-bit device key with domain separation, so a corrupted or edited
 * ciphertext fails closed with an explicit error instead of decrypting to junk.
 *
 * This module is intentionally free of React Native imports so it can be unit
 * tested directly in Node.
 */
import CryptoJS from 'crypto-js';

const VERSION = 'mm1';
const KEY_HEX_PATTERN = /^[0-9a-f]{64}$/i;
const IV_HEX_PATTERN = /^[0-9a-f]{32}$/i;
const MAC_HEX_PATTERN = /^[0-9a-f]{64}$/i;
const CIPHER_HEX_PATTERN = /^[0-9a-f]+$/i;

function getCrypto(): { getRandomValues?: (array: Uint8Array) => Uint8Array } | null {
  if (typeof globalThis === 'undefined') return null;
  return (globalThis as { crypto?: { getRandomValues?: (array: Uint8Array) => Uint8Array } })
    .crypto ?? null;
}

/** 16 random bytes for the IV. Never falls back to Math.random. */
function randomIvHex(): string {
  const cryptoObj = getCrypto();
  if (!cryptoObj || typeof cryptoObj.getRandomValues !== 'function') {
    throw new Error('No cryptographically secure random source is available on this device.');
  }

  const bytes = new Uint8Array(16);
  cryptoObj.getRandomValues(bytes);
  return Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

function parseKey(keyHex: string): { encKey: CryptoJS.lib.WordArray; macKey: CryptoJS.lib.WordArray } {
  if (typeof keyHex !== 'string' || !KEY_HEX_PATTERN.test(keyHex)) {
    throw new Error('Invalid encryption key.');
  }

  const key = CryptoJS.enc.Hex.parse(keyHex);

  return {
    encKey: CryptoJS.HmacSHA256(CryptoJS.enc.Utf8.parse('medmesh:enc:v1'), key),
    macKey: CryptoJS.HmacSHA256(CryptoJS.enc.Utf8.parse('medmesh:mac:v1'), key),
  };
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;

  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/** Encrypts a string with a 32-byte key (64 hex chars). */
export function encryptString(plaintext: string, keyHex: string): string {
  const { encKey, macKey } = parseKey(keyHex);
  const ivHex = randomIvHex();

  const encrypted = CryptoJS.AES.encrypt(plaintext, encKey, {
    iv: CryptoJS.enc.Hex.parse(ivHex),
    mode: CryptoJS.mode.CBC,
    padding: CryptoJS.pad.Pkcs7,
  });

  const cipherHex = encrypted.ciphertext.toString(CryptoJS.enc.Hex);
  const macHex = CryptoJS.HmacSHA256(`${VERSION}:${ivHex}:${cipherHex}`, macKey).toString(
    CryptoJS.enc.Hex
  );

  return `${VERSION}:${ivHex}:${cipherHex}:${macHex}`;
}

/**
 * Decrypts a payload produced by `encryptString`.
 *
 * Throws on any problem (wrong key, malformed payload, tampered ciphertext or
 * MAC) - there is no path that returns the input unchanged.
 */
export function decryptString(payload: string, keyHex: string): string {
  const { encKey, macKey } = parseKey(keyHex);

  if (typeof payload !== 'string') {
    throw new Error('Invalid ciphertext payload.');
  }

  const parts = payload.split(':');
  if (parts.length !== 4 || parts[0] !== VERSION) {
    throw new Error('Invalid ciphertext payload.');
  }

  const [, ivHex, cipherHex, macHex] = parts;
  if (!IV_HEX_PATTERN.test(ivHex) || !CIPHER_HEX_PATTERN.test(cipherHex) || !MAC_HEX_PATTERN.test(macHex)) {
    throw new Error('Invalid ciphertext payload.');
  }

  const expectedMac = CryptoJS.HmacSHA256(`${VERSION}:${ivHex}:${cipherHex}`, macKey).toString(
    CryptoJS.enc.Hex
  );

  if (!constantTimeEqual(expectedMac, macHex.toLowerCase())) {
    throw new Error('Ciphertext failed integrity check.');
  }

  const decrypted = CryptoJS.AES.decrypt(
    CryptoJS.lib.CipherParams.create({ ciphertext: CryptoJS.enc.Hex.parse(cipherHex) }),
    encKey,
    {
      iv: CryptoJS.enc.Hex.parse(ivHex),
      mode: CryptoJS.mode.CBC,
      padding: CryptoJS.pad.Pkcs7,
    }
  );

  // The MAC above already proved authenticity, so an empty result is simply an
  // empty plaintext (not a decoding failure).
  return decrypted.toString(CryptoJS.enc.Utf8);
}
