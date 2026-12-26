import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { DatabaseService } from '../../src/database/services/PouchDatabaseService';
import { StorageService } from '../../src/database/services/StorageService';
import {
  BACKUP_FORMAT,
  BACKUP_VERSION,
  BackupPayload,
  decodeBackup,
  encodeBackup,
  toBackupDocument,
} from '../../src/backup/backupCodec';
import {
  createEncryptedBackup,
  restoreEncryptedBackup,
} from '../../src/backup/backupService';

jest.mock('../../src/context/AuthContext', () => ({
  useAuth: () => ({ role: 'patient' }),
}));

jest.mock('../../src/context/DatabaseContext', () => ({
  useDatabase: () => ({ refreshCurrentUser: jest.fn(async () => {}) }),
}));

import BackupScreen from '../../src/screens/shared/BackupScreen';

const PouchDBCore = require('pouchdb-core');
const MemoryAdapter = require('pouchdb-adapter-memory');
const PouchDB: any = PouchDBCore.plugin(MemoryAdapter);

const PASS = 'backup123';
const ISO = '2026-01-01T10:00:00.000Z';

function createMemoryDb(): any {
  return new PouchDB(`medmesh_backup_jest_${Math.random().toString(36).slice(2)}`, {
    adapter: 'memory',
  });
}

function installBackend(db: any): DatabaseService {
  const backend = new DatabaseService('jest-backup');
  (backend as any).db = db;
  (backend as any).initialized = true;
  (StorageService.getInstance() as any).backend = backend;
  return backend;
}

function sampleDocuments() {
  return [
    {
      _id: 'user_1',
      type: 'user',
      firstName: 'Sara',
      lastName: 'Ali',
      role: 'patient',
      deviceId: 'dev1',
      isActive: true,
      createdBy: 'dev1',
      createdAt: ISO,
      updatedAt: ISO,
    },
    {
      _id: 'patient_1',
      type: 'patient',
      firstName: 'Omar',
      lastName: 'Hassan',
      patientIdentifiers: [],
      recordCount: 1,
      createdBy: 'dev1',
      createdAt: ISO,
      updatedAt: ISO,
    },
    {
      _id: 'medical_record_1',
      type: 'medical_record',
      patientId: 'patient_1',
      title: 'Lab result',
      content: 'Secret diagnosis: healthy',
      syncStatus: 'local',
      contentHash: 'hash-1',
      author: { type: 'doctor', id: 'user_1', name: 'Dr Sara' },
      createdBy: 'dev1',
      createdAt: ISO,
      updatedAt: ISO,
    },
  ];
}

describe('encrypted backup codec', () => {
  it('encrypts and decrypts a payload without exposing plaintext', () => {
    const payload: BackupPayload = {
      format: BACKUP_FORMAT,
      version: BACKUP_VERSION,
      exportedAt: ISO,
      documents: sampleDocuments() as any,
    };

    const encoded = encodeBackup(payload, PASS);
    expect(encoded).not.toContain('Secret diagnosis');
    expect(encoded).not.toContain('Lab result');

    const decoded = decodeBackup(encoded, PASS);
    expect(decoded.documents).toHaveLength(3);
    expect(decoded.documents[2].title).toBe('Lab result');
    expect(decoded.exportedAt).toBe(ISO);
  });

  it('rejects a wrong passphrase and a tampered ciphertext', () => {
    const payload: BackupPayload = {
      format: BACKUP_FORMAT,
      version: BACKUP_VERSION,
      exportedAt: ISO,
      documents: sampleDocuments() as any,
    };
    const encoded = encodeBackup(payload, PASS);

    expect(() => decodeBackup(encoded, 'wrongpass1')).toThrow(/Incorrect passphrase|damaged/i);

    const envelope = JSON.parse(encoded);
    const last = envelope.data.slice(-1);
    envelope.data = `${envelope.data.slice(0, -1)}${last === 'a' ? 'b' : 'a'}`;
    expect(() => decodeBackup(JSON.stringify(envelope), PASS)).toThrow(/Incorrect passphrase|damaged/i);
  });

  it('rejects malformed input and weak passphrases', () => {
    const payload: BackupPayload = {
      format: BACKUP_FORMAT,
      version: BACKUP_VERSION,
      exportedAt: ISO,
      documents: [],
    };

    expect(() => encodeBackup(payload, 'short')).toThrow(/at least 8/i);
    expect(() => decodeBackup('not json', PASS)).toThrow(/not valid JSON/i);
    expect(() => decodeBackup(JSON.stringify({ format: 'other' }), PASS)).toThrow(/not a MedMesh backup/i);
  });

  it('drops revisions, design documents, internal markers and unsupported types', () => {
    expect(toBackupDocument({ _id: '_design/patients', type: 'patient' })).toBeNull();
    expect(toBackupDocument({ _id: 'meta_marker', type: 'meta' })).toBeNull();
    expect(toBackupDocument({ _id: 'other_1', type: 'unknown' })).toBeNull();
    expect(toBackupDocument({ _id: 'no_type' })).toBeNull();

    const doc = toBackupDocument({
      _id: 'patient_1',
      _rev: '1-abc',
      _attachments: { file: {} },
      type: 'patient',
      firstName: 'Omar',
    });
    expect(doc).toEqual({ _id: 'patient_1', type: 'patient', firstName: 'Omar' });
  });
});

describe('backup service', () => {
  let db: any;
  let restoredDb: any;

  beforeEach(() => {
    db = createMemoryDb();
    restoredDb = createMemoryDb();
    installBackend(db);
  });

  afterEach(async () => {
    await db.destroy();
    await restoredDb.destroy();
  });

  it('exports user data and ignores internal documents', async () => {
    for (const doc of sampleDocuments()) {
      await db.put(doc);
    }
    await db.put({
      _id: 'meta_patient_search_backfill_v1',
      type: 'meta',
      createdAt: ISO,
      updatedAt: ISO,
    });

    const result = await createEncryptedBackup(PASS);
    expect(result.documentCount).toBe(3);
    expect(result.counts).toEqual({ user: 1, patient: 1, medical_record: 1 });
    expect(result.text).not.toContain('Secret diagnosis');
  });

  it('restores a backup into an empty database and is idempotent', async () => {
    for (const doc of sampleDocuments()) {
      await db.put(doc);
    }
    const backup = await createEncryptedBackup(PASS);

    const restoredBackend = installBackend(restoredDb);
    const first = await restoreEncryptedBackup(backup.text, PASS);
    expect(first).toMatchObject({ total: 3, restored: 3, failed: 0 });
    expect(first.counts).toEqual({ user: 1, patient: 1, medical_record: 1 });

    const record = await restoredBackend.getDocument<any>('medical_record_1');
    expect(record?.content).toBe('Secret diagnosis: healthy');

    const second = await restoreEncryptedBackup(backup.text, PASS);
    expect(second).toMatchObject({ total: 3, restored: 3, failed: 0 });

    const all = await restoredDb.allDocs({ include_docs: true });
    expect(all.rows.filter((row: any) => !row.id.startsWith('_design/'))).toHaveLength(3);
  }, 30000);

  it('leaves local data untouched when the passphrase is wrong', async () => {
    for (const doc of sampleDocuments()) {
      await db.put(doc);
    }
    const backup = await createEncryptedBackup(PASS);

    const targetBackend = installBackend(restoredDb);
    await targetBackend.putDocument({
      _id: 'patient_existing',
      type: 'patient',
      firstName: 'Existing',
      lastName: 'Patient',
      patientIdentifiers: [],
      recordCount: 0,
      createdBy: 'dev2',
      createdAt: ISO,
      updatedAt: ISO,
    } as any);

    await expect(restoreEncryptedBackup(backup.text, 'wrongpass1')).rejects.toThrow(
      /Incorrect passphrase|damaged/i
    );

    const all = await restoredDb.allDocs({ include_docs: true });
    expect(all.rows.map((row: any) => row.id)).toEqual(['patient_existing']);
  });

  it('pages through all documents with a cursor', async () => {
    const backend = installBackend(db);
    for (let i = 0; i < 5; i += 1) {
      await db.put({
        _id: `patient_${i}`,
        type: 'patient',
        firstName: `P${i}`,
        lastName: 'Test',
        patientIdentifiers: [],
        recordCount: 0,
        createdBy: 'dev1',
        createdAt: ISO,
        updatedAt: ISO,
      });
    }

    const seen: string[] = [];
    let startAfterId: string | null = null;
    for (;;) {
      const page = await backend.getAllDocumentsPage<any>({ limit: 2, startAfterId });
      seen.push(...page.docs.map((doc) => doc._id));
      if (!page.hasMore || !page.lastId) break;
      startAfterId = page.lastId;
    }

    expect(seen).toEqual([
      'patient_0',
      'patient_1',
      'patient_2',
      'patient_3',
      'patient_4',
    ]);
  });
});

describe('backup screen', () => {
  it('renders create and restore sections', () => {
    render(<BackupScreen />);
    expect(screen.getByText('Backup & Restore')).toBeTruthy();
    expect(screen.getByText('Create Backup')).toBeTruthy();
    expect(screen.getAllByText('Restore Backup').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByPlaceholderText('Confirm passphrase')).toBeTruthy();
  });
});
