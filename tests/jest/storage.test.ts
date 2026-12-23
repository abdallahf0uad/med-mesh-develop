import { DatabaseService } from '../../src/database/services/PouchDatabaseService';
import { StorageService } from '../../src/database/services/StorageService';
import { PouchPatientRepository } from '../../src/database/repositories/PouchPatientRepository';
import { PouchMedicalRecordRepository } from '../../src/database/repositories/PouchMedicalRecordRepository';

// Real PouchDB with the in-memory adapter: exercises create/read/update/delete
// and the allDocs cursor without needing IndexedDB or a native module.
const PouchDBCore = require('pouchdb-core');
const MemoryAdapter = require('pouchdb-adapter-memory');
const FindPlugin = require('pouchdb-find');
const PouchDB: any = PouchDBCore.plugin(MemoryAdapter).plugin(FindPlugin);

describe('storage', () => {
  let db: any;
  let storage: StorageService;

  beforeEach(async () => {
    db = new PouchDB(`medmesh_jest_${Math.random().toString(36).slice(2)}`, {
      adapter: 'memory',
    });

    await db.createIndex({
      ddoc: 'patients',
      name: 'patient-index',
      index: { fields: ['type', 'firstName', 'lastName', 'createdAt'] },
    });
    await db.createIndex({
      ddoc: 'patients',
      name: 'patient-number-index',
      index: { fields: ['type', 'patientNumber'] },
    });
    await db.createIndex({
      ddoc: 'patients',
      name: 'patient-search-index',
      index: { fields: ['type', 'searchName'] },
    });
    await db.createIndex({
      ddoc: 'patients',
      name: 'patient-owner-index',
      index: { fields: ['type', 'createdBy', 'createdAt'] },
    });
    await db.createIndex({
      ddoc: 'medical-records',
      name: 'record-patient-index',
      index: { fields: ['type', 'patientId', 'createdAt'] },
    });

    // createRecord() updates the patient's record count; give it a real patient.
    await db.put({
      _id: 'patient_test',
      type: 'patient',
      firstName: 'Test',
      lastName: 'Patient',
      patientIdentifiers: [],
      recordCount: 0,
      createdBy: 'device_test',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    const backend = new DatabaseService('jest');
    (backend as any).db = db;

    storage = StorageService.getInstance();
    (storage as any).backend = backend;
  });

  afterEach(async () => {
    await db.destroy();
  });

  it('creates, reads, updates and deletes a medical record', async () => {
    const repo = new PouchMedicalRecordRepository();
    const created = await repo.createRecord({
      patientId: 'patient_test',
      title: 'Visit note',
      content: 'Blood pressure normal',
      syncStatus: 'local',
      createdBy: 'device_test',
      author: { type: 'doctor', id: 'doctor_test', name: 'Dr Test' },
    } as any);

    expect(created._id).toContain('medical_record_');
    expect((await repo.getRecord(created._id))?.title).toBe('Visit note');

    const updated = await repo.updateRecord(created._id, { title: 'Updated note' });
    expect(updated.title).toBe('Updated note');

    expect(await repo.deleteRecord(created._id)).toBe(true);
    expect(await repo.getRecord(created._id)).toBeNull();
  });

  it('keeps a patient record listable after the patient document is updated', async () => {
    const recordRepo = new PouchMedicalRecordRepository();
    const patientRepo = new PouchPatientRepository();

    const created = await recordRepo.createRecord({
      patientId: 'patient_test',
      title: 'Chest XRay',
      content: 'Mild infection in right lung',
      syncStatus: 'local',
      createdBy: 'device_test',
      author: { type: 'doctor', id: 'doctor_test', name: 'Dr Test' },
    } as any);

    // createRecord() already updates the patient once; a second patient update
    // used to tombstone the record's index row on the AsyncStorage adapter.
    await patientRepo.updatePatient('patient_test', { recordCount: 1 });

    const page = await recordRepo.getRecordsByPatientPage('patient_test', {
      limit: 20,
    });
    expect(page.items.map((record) => record._id)).toEqual([created._id]);
  });

  it('returns 20 patients then the next 20 with no duplicates', async () => {
    const repo = new PouchPatientRepository();
    for (let i = 0; i < 45; i += 1) {
      await repo.createPatient({
        firstName: `Patient${i}`,
        lastName: 'Test',
        createdBy: 'device_test',
        patientIdentifiers: [],
      } as any);
    }

    const first = await repo.getPatientsPage({ limit: 20 });
    expect(first.items).toHaveLength(20);
    expect(first.hasMore).toBe(true);
    expect(first.nextCursor).toBeTruthy();

    const second = await repo.getPatientsPage({
      limit: 20,
      cursor: first.nextCursor,
    });
    expect(second.items).toHaveLength(20);

    const ids = [...first.items, ...second.items].map((patient) => patient._id);
    expect(new Set(ids).size).toBe(40);
  });

  it('assigns a unique 9-digit numeric Patient ID to each new patient', async () => {
    const repo = new PouchPatientRepository();
    const created = [];
    for (let i = 0; i < 10; i += 1) {
      created.push(await repo.createPatient({
        firstName: `Patient${i}`,
        lastName: 'Test',
        createdBy: 'device_test',
        patientIdentifiers: [],
      } as any));
    }

    const numbers = created.map((patient) => patient.patientNumber);
    expect(numbers.every((n) => /^\d{9}$/.test(String(n)))).toBe(true);
    expect(new Set(numbers).size).toBe(10);
  });

  it('resolves the local patient profile by createdBy', async () => {
    const repo = new PouchPatientRepository();
    const local = await repo.createPatient({
      firstName: 'Local',
      lastName: 'Patient',
      createdBy: 'patient_device',
      patientIdentifiers: [],
    } as any);
    await repo.createPatient({
      firstName: 'Synced',
      lastName: 'Patient',
      createdBy: 'doctor_device',
      patientIdentifiers: [],
    } as any);

    const found = await repo.getPatientByCreatedBy('patient_device');
    expect(found?._id).toBe(local._id);
    expect(await repo.getPatientByCreatedBy('missing_device')).toBeNull();
  });

  it('searches patients through the normalised name index', async () => {
    const repo = new PouchPatientRepository();
    await repo.createPatient({
      firstName: 'Ahmad',
      lastName: 'Ali',
      createdBy: 'device_test',
      patientIdentifiers: [],
    } as any);
    await repo.createPatient({
      firstName: 'Zaid',
      lastName: 'Hassan',
      createdBy: 'device_test',
      patientIdentifiers: [],
    } as any);

    const page = await repo.searchPatientsPage('ahmad', { limit: 20 });
    expect(page.items).toHaveLength(1);
    expect(page.items[0].firstName).toBe('Ahmad');
  });
});
