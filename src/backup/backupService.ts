/**
 * Export/import of local MedMesh data as a passphrase-encrypted backup.
 *
 * Backups contain profile, patient and medical record documents (plus sync
 * operation history). Passwords, device encryption keys and credentials are
 * kept in secure storage and are never included in a backup.
 */
import { BaseDocument } from '../database/types/pouchdb';
import { StorageService } from '../database/services/StorageService';
import {
  BACKUP_FORMAT,
  BACKUP_VERSION,
  BackupDocument,
  BackupPayload,
  countDocumentsByType,
  decodeBackup,
  encodeBackup,
  toBackupDocument,
} from './backupCodec';

export interface BackupCounts {
  [type: string]: number;
}

export interface CreateBackupResult {
  text: string;
  createdAt: string;
  documentCount: number;
  counts: BackupCounts;
}

export interface RestoreBackupResult {
  total: number;
  restored: number;
  failed: number;
  counts: BackupCounts;
  errors: string[];
}

async function ensureStorageReady(): Promise<StorageService> {
  const storage = StorageService.getInstance();
  if (!storage.isInitialized()) {
    await storage.initialize();
  }
  return storage;
}

async function collectBackupDocuments(storage: StorageService): Promise<BackupDocument[]> {
  const backend = storage.getBackend();
  const documents: BackupDocument[] = [];
  let startAfterId: string | null = null;

  for (;;) {
    const page: {
      docs: BaseDocument[];
      lastId: string | null;
      hasMore: boolean;
    } = await backend.getAllDocumentsPage<BaseDocument>({
      limit: 200,
      startAfterId,
    });

    for (const doc of page.docs) {
      const backupDoc = toBackupDocument(doc);
      if (backupDoc) documents.push(backupDoc);
    }

    if (!page.hasMore || !page.lastId) break;
    startAfterId = page.lastId;
  }

  return documents;
}

export async function createEncryptedBackup(passphrase: string): Promise<CreateBackupResult> {
  const storage = await ensureStorageReady();
  const documents = await collectBackupDocuments(storage);
  const exportedAt = new Date().toISOString();

  const payload: BackupPayload = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt,
    documents,
  };
  const text = encodeBackup(payload, passphrase);

  return {
    text,
    createdAt: exportedAt,
    documentCount: documents.length,
    counts: countDocumentsByType(documents),
  };
}

export async function restoreEncryptedBackup(
  text: string,
  passphrase: string
): Promise<RestoreBackupResult> {
  // Decode before touching the database so a wrong passphrase or damaged
  // backup leaves local data completely unchanged.
  const payload = decodeBackup(text, passphrase);
  const storage = await ensureStorageReady();
  const backend = storage.getBackend();

  const counts: BackupCounts = {};
  const errors: string[] = [];
  let restored = 0;
  let failed = 0;

  for (const doc of payload.documents) {
    try {
      await backend.putDocument(doc as unknown as BaseDocument);
      restored += 1;
      counts[doc.type] = (counts[doc.type] ?? 0) + 1;
    } catch (error) {
      failed += 1;
      if (errors.length < 5) {
        const message = error instanceof Error ? error.message : String(error);
        errors.push(`${doc._id}: ${message}`);
      }
    }
  }

  return {
    total: payload.documents.length,
    restored,
    failed,
    counts,
    errors,
  };
}
