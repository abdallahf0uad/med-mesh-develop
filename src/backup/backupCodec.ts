/**
 * Encrypted backup format for local MedMesh data.
 *
 * A backup is a JSON envelope whose `data` field is encrypted with
 * AES-256-CBC + HMAC-SHA256 (see `src/crypto/recordCrypto.ts`). The
 * encryption key is derived from the user's passphrase with PBKDF2-HMAC-SHA256
 * and a random per-backup salt. The passphrase itself is never stored anywhere.
 *
 * This module is intentionally free of React Native imports so it can be unit
 * tested directly in Node.
 */
import CryptoJS from 'crypto-js';
import { decryptString, encryptString } from '../crypto/recordCrypto';
import { randomHex } from '../security/random';
import { validatePassword } from '../utils/validation';

export const BACKUP_FORMAT = 'medmesh-backup';
export const BACKUP_VERSION = 1;
export const BACKUP_KDF_ITERATIONS = 20000;
export const BACKUP_CIPHER = 'AES-256-CBC+HMAC-SHA256';

/** Document types that are part of the user's medical data. */
export const BACKUP_DOCUMENT_TYPES = [
  'user',
  'patient',
  'medical_record',
  'sync_operation',
] as const;

export type BackupDocumentType = (typeof BACKUP_DOCUMENT_TYPES)[number];

const SUPPORTED_TYPES = new Set<string>(BACKUP_DOCUMENT_TYPES);
const SALT_PATTERN = /^[0-9a-f]{32}$/i;
const MAX_BACKUP_DOCUMENTS = 200000;

export interface BackupDocument {
  _id: string;
  type: BackupDocumentType;
  [key: string]: unknown;
}

export interface BackupPayload {
  format: typeof BACKUP_FORMAT;
  version: number;
  exportedAt: string;
  documents: BackupDocument[];
}

export interface BackupEnvelope {
  format: typeof BACKUP_FORMAT;
  version: number;
  createdAt: string;
  kdf: {
    name: 'PBKDF2';
    hash: 'SHA-256';
    iterations: number;
    salt: string;
  };
  cipher: string;
  data: string;
}

/** Returns null when the passphrase is acceptable, or a short error message. */
export function validateBackupPassphrase(passphrase: string): string | null {
  return validatePassword(passphrase);
}

/**
 * Normalises a stored document for backup. Returns null for design documents,
 * internal markers and unsupported document types. `_rev` and `_attachments`
 * are dropped because a backup restores content, not a database revision chain.
 */
export function toBackupDocument(raw: unknown): BackupDocument | null {
  if (!raw || typeof raw !== 'object') return null;
  const doc = raw as Record<string, unknown>;

  if (typeof doc._id !== 'string' || !doc._id) return null;
  if (doc._id.startsWith('_design/') || doc._id.startsWith('meta_')) return null;
  if (typeof doc.type !== 'string' || !SUPPORTED_TYPES.has(doc.type)) return null;

  const { _rev: _ignoredRev, _attachments: _ignoredAttachments, ...rest } = doc;
  return rest as BackupDocument;
}

export function normalizeBackupDocuments(rawDocuments: unknown[]): BackupDocument[] {
  const documents: BackupDocument[] = [];
  for (const raw of rawDocuments) {
    const doc = toBackupDocument(raw);
    if (doc) documents.push(doc);
  }
  return documents;
}

export function countDocumentsByType(documents: BackupDocument[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const doc of documents) {
    counts[doc.type] = (counts[doc.type] ?? 0) + 1;
  }
  return counts;
}

export function deriveBackupKey(passphrase: string, saltHex: string): string {
  if (typeof passphrase !== 'string' || passphrase.length === 0) {
    throw new Error('Backup passphrase is required.');
  }
  if (!SALT_PATTERN.test(saltHex)) {
    throw new Error('Invalid backup salt.');
  }

  return CryptoJS.PBKDF2(passphrase, CryptoJS.enc.Hex.parse(saltHex), {
    keySize: 256 / 32,
    iterations: BACKUP_KDF_ITERATIONS,
    hasher: CryptoJS.algo.SHA256,
  }).toString(CryptoJS.enc.Hex);
}

export function encodeBackup(payload: BackupPayload, passphrase: string): string {
  const passphraseError = validateBackupPassphrase(passphrase);
  if (passphraseError) {
    throw new Error(passphraseError);
  }

  if (!payload || payload.format !== BACKUP_FORMAT || payload.version !== BACKUP_VERSION) {
    throw new Error('Invalid backup payload.');
  }

  const documents = normalizeBackupDocuments(payload.documents);
  if (documents.length > MAX_BACKUP_DOCUMENTS) {
    throw new Error('Backup contains too many documents.');
  }

  const createdAt = payload.exportedAt || new Date().toISOString();
  const salt = randomHex(16);
  const key = deriveBackupKey(passphrase, salt);
  const plaintext = JSON.stringify({
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: createdAt,
    documents,
  });
  const data = encryptString(plaintext, key);

  const envelope: BackupEnvelope = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    createdAt,
    kdf: {
      name: 'PBKDF2',
      hash: 'SHA-256',
      iterations: BACKUP_KDF_ITERATIONS,
      salt,
    },
    cipher: BACKUP_CIPHER,
    data,
  };

  return JSON.stringify(envelope, null, 2);
}

export function decodeBackup(text: string, passphrase: string): BackupPayload {
  if (typeof text !== 'string' || !text.trim()) {
    throw new Error('Backup text is empty.');
  }
  if (typeof passphrase !== 'string' || passphrase.length === 0) {
    throw new Error('Backup passphrase is required.');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('Backup data is not valid JSON.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Backup data is not valid.');
  }

  const envelope = parsed as Partial<BackupEnvelope>;
  if (envelope.format !== BACKUP_FORMAT) {
    throw new Error('This is not a MedMesh backup.');
  }
  if (envelope.version !== BACKUP_VERSION) {
    throw new Error('This backup version is not supported.');
  }

  const kdf = envelope.kdf;
  if (
    !kdf ||
    kdf.name !== 'PBKDF2' ||
    kdf.hash !== 'SHA-256' ||
    kdf.iterations !== BACKUP_KDF_ITERATIONS ||
    typeof kdf.salt !== 'string' ||
    !SALT_PATTERN.test(kdf.salt)
  ) {
    throw new Error('Backup encryption settings are not supported.');
  }
  if (envelope.cipher !== BACKUP_CIPHER || typeof envelope.data !== 'string') {
    throw new Error('Backup encryption settings are not supported.');
  }

  const key = deriveBackupKey(passphrase, kdf.salt);
  let plaintext: string;
  try {
    plaintext = decryptString(envelope.data, key);
  } catch {
    throw new Error('Incorrect passphrase or damaged backup.');
  }

  let payload: unknown;
  try {
    payload = JSON.parse(plaintext);
  } catch {
    throw new Error('Backup contents are damaged.');
  }

  if (!payload || typeof payload !== 'object') {
    throw new Error('Backup contents are damaged.');
  }

  const inner = payload as Partial<BackupPayload>;
  if (inner.format !== BACKUP_FORMAT || inner.version !== BACKUP_VERSION) {
    throw new Error('Backup contents are damaged.');
  }
  if (!Array.isArray(inner.documents)) {
    throw new Error('Backup contents are damaged.');
  }
  if (inner.documents.length > MAX_BACKUP_DOCUMENTS) {
    throw new Error('Backup contains too many documents.');
  }

  const documents: BackupDocument[] = [];
  for (const raw of inner.documents) {
    const doc = toBackupDocument(raw);
    if (!doc) {
      throw new Error('Backup contains an unsupported document.');
    }
    documents.push(doc);
  }

  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: typeof inner.exportedAt === 'string' ? inner.exportedAt : new Date(0).toISOString(),
    documents,
  };
}
