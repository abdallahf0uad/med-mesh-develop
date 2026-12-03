/**
 * The single authentication service.
 *
 * This is the only module allowed to create or check a password. It stores a
 * random 16-byte salt and a PBKDF2-HMAC-SHA256 hash in `expo-secure-store`
 * (Android Keystore / iOS Keychain). The plaintext password is never written
 * anywhere - not to PouchDB, AsyncStorage, MMKV, logs or navigation params - and
 * the hash itself is not treated as a secret that can be replayed.
 *
 * This is local-device protection: there is no server, so the goal is to stop
 * someone who picks up an unlocked phone from opening medical records.
 */
import 'react-native-get-random-values';
import CryptoJS from 'crypto-js';
import { SecureStore } from '../security/secureStore';
import { randomHex } from '../security/random';
import { validateNewPassword } from '../utils/validation';

/**
 * Pure-JS PBKDF2 is slow, so the iteration count trades brute-force cost against
 * login latency on low-end phones. Never lower this without a measured reason;
 * if a native KDF is added later, raise it substantially.
 */
const ITERATIONS = 20_000;
const KEY_SIZE_WORDS = 256 / 32;
const SALT_BYTES = 16;

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 30_000;

/** The app has exactly one device owner; callers may pass an explicit id. */
export const DEFAULT_USER_ID = 'device-owner';

export const MIN_PASSWORD_LENGTH = 8;

interface CredentialRecord {
  version: 2;
  salt: string;
  hash: string;
  iterations: number;
  updatedAt: string;
}

interface AttemptRecord {
  failures: number;
  lockedUntil: number;
}

function credentialKey(userId: string): string {
  return `medmesh.auth.credential.${userId}`;
}

function attemptKey(userId: string): string {
  return `medmesh.auth.attempts.${userId}`;
}

function normaliseUserId(userId?: string): string {
  return userId && userId.trim() ? userId.trim() : DEFAULT_USER_ID;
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
    // A corrupted record cannot authenticate anyone; treat it as missing.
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

/** Whether a password has ever been set for this device user. */
export function hasPassword(userId?: string): boolean {
  return readCredential(normaliseUserId(userId)) !== null;
}

/**
 * Creates or replaces the password for a device user.
 *
 * The caller (the create-password screens) already shows the requirement text;
 * the same rule is enforced here so no other entry point can store a weak one.
 */
export async function setPassword(password: string, userId?: string): Promise<void> {
  const id = normaliseUserId(userId);

  const passwordError = validateNewPassword(password);
  if (passwordError) {
    throw new Error(passwordError);
  }

  const salt = randomHex(SALT_BYTES);
  const record: CredentialRecord = {
    version: 2,
    salt,
    hash: derive(password, salt, ITERATIONS),
    iterations: ITERATIONS,
    updatedAt: new Date().toISOString(),
  };

  SecureStore.setItem(credentialKey(id), JSON.stringify(record));
  writeAttempts(id, { failures: 0, lockedUntil: 0 });
}

/**
 * Checks a password. Returns `false` for a wrong password, an empty password,
 * a missing credential or an active lockout; callers show a generic error and
 * use `getLockoutRemainingMs` only to explain a temporary lock.
 */
export async function verifyPassword(password: string, userId?: string): Promise<boolean> {
  const id = normaliseUserId(userId);

  if (!password) return false;

  const credential = readCredential(id);
  if (!credential) return false;

  const attempts = readAttempts(id);
  const now = Date.now();
  if (attempts.lockedUntil > now) {
    return false;
  }

  const candidate = derive(password, credential.salt, credential.iterations);

  if (constantTimeEqual(candidate, credential.hash)) {
    writeAttempts(id, { failures: 0, lockedUntil: 0 });
    return true;
  }

  const failures = attempts.failures + 1;
  const lockedUntil = failures >= MAX_FAILED_ATTEMPTS ? now + LOCKOUT_MS : 0;

  writeAttempts(id, { failures: lockedUntil ? 0 : failures, lockedUntil });
  return false;
}

/** Milliseconds left on the brute-force lockout (0 when not locked). */
export function getLockoutRemainingMs(userId?: string): number {
  const attempts = readAttempts(normaliseUserId(userId));
  return Math.max(0, attempts.lockedUntil - Date.now());
}

/** Removes the credential and the attempt counter for a device user. */
export async function clearCredentials(userId?: string): Promise<void> {
  const id = normaliseUserId(userId);
  await SecureStore.removeItem(credentialKey(id));
  await SecureStore.removeItem(attemptKey(id));
}

export const AuthService = {
  setPassword,
  verifyPassword,
  hasPassword,
  clearCredentials,
  getLockoutRemainingMs,
  DEFAULT_USER_ID,
  MIN_PASSWORD_LENGTH,
};

export default AuthService;
