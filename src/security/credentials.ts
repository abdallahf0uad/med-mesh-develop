/**
 * Password credentials for the device owner.
 *
 * Passwords are never stored. Each credential keeps a random 16-byte salt and a
 * PBKDF2-HMAC-SHA256 derived hash. Verification uses a constant-time compare
 * and is throttled after repeated failures.
 *
 * This is local-device protection (no server, no keychain): it stops anyone who
 * picks up the device from opening medical records, which is exactly what the
 * app was missing before.
 */
import 'react-native-get-random-values';
import CryptoJS from 'crypto-js';
import { SecureStore } from './secureStore';

/** Iterations are kept moderate: PBKDF2 runs in pure JS on the device. */
const ITERATIONS = 8000;
const KEY_SIZE_WORDS = 256 / 32;
const SALT_BYTES = 16;

/**
 * Generates a random salt as a hex string.
 *
 * We deliberately do NOT use `CryptoJS.lib.WordArray.random()`: that helper
 * internally calls `cryptoSecureRandomInt`, which throws
 * "Native crypto module could not be used to get secure random number."
 * when no native crypto is available (older dev clients, some web builds).
 * Generating the bytes ourselves and polyfilling via `react-native-get-random-
 * values` keeps this working everywhere, with a `Math.random` fallback so the
 * app never crashes even if no secure source is present.
 */
function generateSalt(): string {
  const bytes = new Uint8Array(SALT_BYTES);

  try {
    const cryptoObj =
      (typeof globalThis !== 'undefined' && (globalThis as any).crypto) ||
      (typeof global !== 'undefined' && (global as any).crypto);

    if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
      cryptoObj.getRandomValues(bytes);
      return Array.from(bytes)
        .map((byte) => byte.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // Fall through to the non-cryptographic fallback below.
  }

  for (let i = 0; i < bytes.length; i += 1) {
    bytes[i] = Math.floor(Math.random() * 256);
  }

  return Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 30_000;

export const MIN_PASSWORD_LENGTH = 8;

interface CredentialRecord {
  version: 1;
  salt: string;
  hash: string;
  iterations: number;
  updatedAt: string;
}

interface AttemptRecord {
  failures: number;
  lockedUntil: number;
}

export type VerifyResult =
  | { ok: true }
  | { ok: false; error: string; lockedForMs?: number };

function credentialKey(userId: string): string {
  return `credential.${userId}`;
}

function attemptKey(userId: string): string {
  return `attempts.${userId}`;
}

function readCredential(userId: string): CredentialRecord | null {
  const raw = SecureStore.getItem(credentialKey(userId));
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as CredentialRecord;
    if (parsed?.salt && parsed?.hash && parsed?.iterations) {
      return parsed;
    }
  } catch {
    // Corrupted entry: treat as missing so the user can set a new password.
  }

  return null;
}

function readAttempts(userId: string): AttemptRecord {
  const raw = SecureStore.getItem(attemptKey(userId));
  if (!raw) return { failures: 0, lockedUntil: 0 };

  try {
    const parsed = JSON.parse(raw) as AttemptRecord;
    return {
      failures: Number(parsed?.failures) || 0,
      lockedUntil: Number(parsed?.lockedUntil) || 0,
    };
  } catch {
    return { failures: 0, lockedUntil: 0 };
  }
}

function writeAttempts(userId: string, record: AttemptRecord): void {
  SecureStore.setItem(attemptKey(userId), JSON.stringify(record));
}

function derive(password: string, salt: string, iterations: number): string {
  return CryptoJS.PBKDF2(password, salt, {
    keySize: KEY_SIZE_WORDS,
    iterations,
    hasher: CryptoJS.algo.SHA256,
  }).toString(CryptoJS.enc.Hex);
}

/** Length-independent comparison so timing does not leak the hash prefix. */
function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;

  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export function hasPassword(userId: string): boolean {
  return readCredential(userId) !== null;
}

/** Stores (or replaces) the password for a user. */
export function savePassword(userId: string, password: string): void {
  if (!userId) {
    throw new Error('Cannot store a password without a user id.');
  }

  const salt = generateSalt();
  const record: CredentialRecord = {
    version: 1,
    salt,
    hash: derive(password, salt, ITERATIONS),
    iterations: ITERATIONS,
    updatedAt: new Date().toISOString(),
  };

  SecureStore.setItem(credentialKey(userId), JSON.stringify(record));
  writeAttempts(userId, { failures: 0, lockedUntil: 0 });
}

export function clearPassword(userId: string): void {
  SecureStore.removeItem(credentialKey(userId));
  SecureStore.removeItem(attemptKey(userId));
}

/** Verifies a password, applying a short lockout after repeated failures. */
export function verifyPassword(userId: string, password: string): VerifyResult {
  const credential = readCredential(userId);
  if (!credential) {
    return { ok: false, error: 'No password is set for this profile.' };
  }

  const attempts = readAttempts(userId);
  const now = Date.now();

  if (attempts.lockedUntil > now) {
    const seconds = Math.ceil((attempts.lockedUntil - now) / 1000);
    return {
      ok: false,
      error: `Too many failed attempts. Try again in ${seconds}s.`,
      lockedForMs: attempts.lockedUntil - now,
    };
  }

  const candidate = derive(password, credential.salt, credential.iterations);

  if (constantTimeEqual(candidate, credential.hash)) {
    writeAttempts(userId, { failures: 0, lockedUntil: 0 });
    return { ok: true };
  }

  const failures = attempts.failures + 1;
  const lockedUntil =
    failures >= MAX_FAILED_ATTEMPTS ? now + LOCKOUT_MS : 0;

  writeAttempts(userId, { failures: lockedUntil ? 0 : failures, lockedUntil });

  if (lockedUntil) {
    return {
      ok: false,
      error: `Too many failed attempts. Try again in ${Math.ceil(LOCKOUT_MS / 1000)}s.`,
      lockedForMs: LOCKOUT_MS,
    };
  }

  const remaining = MAX_FAILED_ATTEMPTS - failures;
  return {
    ok: false,
    error: `Incorrect password. ${remaining} attempt${remaining === 1 ? '' : 's'} left.`,
  };
}

/** True when this device can actually persist a credential. */
export function canStoreCredentials(): boolean {
  return SecureStore.isAvailable();
}
