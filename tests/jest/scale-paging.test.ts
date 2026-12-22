import { DatabaseService } from '../../src/database/services/PouchDatabaseService';
import { StorageService } from '../../src/database/services/StorageService';
import { PouchPatientRepository } from '../../src/database/repositories/PouchPatientRepository';

// Real PouchDB on the in-memory adapter with 5,000 patients: scrolls every
// page through the same repository calls the doctors' list screen uses.
const PouchDBCore = require('pouchdb-core');
const MemoryAdapter = require('pouchdb-adapter-memory');
const FindPlugin = require('pouchdb-find');
const PouchDB: any = PouchDBCore.plugin(MemoryAdapter).plugin(FindPlugin);

const PATIENT_COUNT = 5000;
const PAGE_SIZE = 20;

jest.setTimeout(120000);

describe('patient scale', () => {
  let db: any;
  let patients: PouchPatientRepository;

  beforeAll(async () => {
    db = new PouchDB(`medmesh_scale_${Math.random().toString(36).slice(2)}`, {
      adapter: 'memory',
    });

    await db.createIndex({
      ddoc: 'patients',
      name: 'patient-index',
      index: { fields: ['type', 'firstName', 'lastName', 'createdAt'] },
    });
    await db.createIndex({
      ddoc: 'patients',
      name: 'patient-search-index',
      index: { fields: ['type', 'searchName'] },
    });

    const docs = [];
    for (let i = 0; i < PATIENT_COUNT; i += 1) {
      const firstName = `Patient${i}`;
      const lastName = `Surname${i % 251}`;
      const now = new Date(1700000000000 + i * 1000).toISOString();
      docs.push({
        _id: `patient_scale_${String(i).padStart(5, '0')}`,
        type: 'patient',
        firstName,
        lastName,
        searchName: `${firstName} ${lastName}`.toLowerCase(),
        patientIdentifiers: [
          { type: 'medical_id', value: `MRN-${String(i).padStart(6, '0')}` },
        ],
        recordCount: 0,
        createdBy: 'device_scale',
        createdAt: now,
        updatedAt: now,
      });
    }
    await db.bulkDocs(docs);

    const backend = new DatabaseService('jest_scale');
    (backend as any).db = db;
    const storage = StorageService.getInstance();
    (storage as any).backend = backend;

    patients = new PouchPatientRepository();
  });

  afterAll(async () => {
    await db.destroy();
  });

  it('scrolls all 5,000 patients 20 at a time without duplicates', async () => {
    const seen = new Set<string>();
    let cursor: string | null = null;
    let pages = 0;

    for (;;) {
      const page = await patients.getPatientsPage({
        limit: PAGE_SIZE,
        cursor: cursor ?? undefined,
      });

      if (page.items.length === 0) break;
      pages += 1;

      expect(page.items.length).toBeLessThanOrEqual(PAGE_SIZE);
      for (const patient of page.items) {
        expect(seen.has(patient._id)).toBe(false);
        seen.add(patient._id);
      }

      cursor = page.nextCursor;
      if (!page.hasMore || !cursor) break;
      expect(pages).toBeLessThan(PATIENT_COUNT);
    }

    expect(pages).toBe(PATIENT_COUNT / PAGE_SIZE);
    expect(seen.size).toBe(PATIENT_COUNT);
  });

  it('finds a patient near the end of the 5,000 through paged search', async () => {
    const result = await patients.searchPatientsPage('patient4242', {
      limit: PAGE_SIZE,
    });

    const match = result.items.find((patient) => patient.firstName === 'Patient4242');
    expect(match).toBeDefined();
  });
});
