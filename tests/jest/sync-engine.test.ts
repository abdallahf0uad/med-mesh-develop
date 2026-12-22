import { DatabaseService } from '../../src/database/services/PouchDatabaseService';
import type {
  MedicalRecordDocument,
  PatientDocument,
} from '../../src/database/types/pouchdb';
import { SyncEngine } from '../../src/sync/SyncEngine';
import { InMemoryTransport } from '../../src/sync/transports/InMemoryTransport';

// Real PouchDB with the in-memory adapter on both devices: the same storage
// code path as production, but two independent databases exchanging sync
// messages through an in-memory transport.
const PouchDBCore = require('pouchdb-core');
const MemoryAdapter = require('pouchdb-adapter-memory');
const FindPlugin = require('pouchdb-find');
const PouchDB: any = PouchDBCore.plugin(MemoryAdapter).plugin(FindPlugin);

interface Device {
  rawDb: any;
  db: DatabaseService;
  transport: InMemoryTransport;
  engine: SyncEngine;
}

async function createDevice(
  id: string,
  transport: InMemoryTransport,
  options: { timeoutMs?: number } = {}
): Promise<Device> {
  const rawDb = new PouchDB(`medmesh_sync_${id}_${Math.random().toString(36).slice(2)}`, {
    adapter: 'memory',
  });
  const db = new DatabaseService(`jest_sync_${id}`);
  (db as any).db = rawDb;
  (db as any).initialized = true;
  const engine = new SyncEngine({
    db,
    transport,
    deviceId: `device-${id}`,
    userId: `user-${id}`,
    timeoutMs: options.timeoutMs,
  });
  return { rawDb, db, transport, engine };
}

async function addPatient(
  device: Device,
  firstName: string,
  lastName: string
): Promise<PatientDocument> {
  return device.db.createImmutableRecord<PatientDocument>({
    type: 'patient',
    firstName,
    lastName,
    searchName: `${firstName} ${lastName}`.toLowerCase(),
    patientIdentifiers: [{ type: 'medical_id', value: `ID-${firstName}` }],
    recordCount: 0,
    createdBy: `device-${device.db}`,
  } as any);
}

async function addRecord(
  device: Device,
  patientId: string,
  title: string,
  content: string,
  syncStatus: 'local' | 'synced' = 'local'
): Promise<MedicalRecordDocument> {
  return device.db.createImmutableRecord<MedicalRecordDocument>({
    type: 'medical_record',
    patientId,
    title,
    content,
    syncStatus,
    createdBy: 'device-test',
    author: { type: 'doctor', id: 'doctor-1', name: 'Dr Ali' },
  } as any);
}

async function countShareableDocs(device: Device): Promise<number> {
  const patients = await device.rawDb.allDocs({ include_docs: true });
  return patients.rows.filter((row: any) => {
    const type = row.doc?.type;
    return type === 'patient' || type === 'medical_record';
  }).length;
}

describe('SyncEngine two-device sync', () => {
  let a: Device;
  let b: Device;

  beforeEach(async () => {
    const [ta, tb] = InMemoryTransport.createPair('device-b', 'device-a');
    // createPair returns transports whose peer is the other one; the first
    // transport belongs to device A and must send to device B's id.
    const [transportA, transportB] = InMemoryTransport.createPair('device-a', 'device-b');
    void ta;
    void tb;
    a = await createDevice('a', transportA);
    b = await createDevice('b', transportB);
  });

  afterEach(async () => {
    a.engine.dispose();
    b.engine.dispose();
    await a.rawDb.destroy();
    await b.rawDb.destroy();
  });

  it('exchanges patients and medical records in both directions and marks them synced', async () => {
    const patientA = await addPatient(a, 'Sara', 'Ahmad');
    const recordA = await addRecord(a, patientA._id, 'Chest XRay', 'Mild infection in right lung');
    const patientB = await addPatient(b, 'Omar', 'Hassan');
    const recordB = await addRecord(b, patientB._id, 'Blood pressure', '120/80');

    const result = await a.engine.syncWithPeer('device-b');

    expect(result.sentCount).toBe(2);
    expect(result.receivedCount).toBe(2);

    // Device B received A's patient and record.
    const receivedPatient = await b.db.getDocument<PatientDocument>(patientA._id);
    expect(receivedPatient?.firstName).toBe('Sara');
    const receivedRecord = await b.db.getDocument<MedicalRecordDocument>(recordA._id);
    expect(receivedRecord?.title).toBe('Chest XRay');
    expect(receivedRecord?.syncStatus).toBe('synced');

    // Device A received B's patient and record.
    const receivedPatientB = await a.db.getDocument<PatientDocument>(patientB._id);
    expect(receivedPatientB?.firstName).toBe('Omar');
    const receivedRecordB = await a.db.getDocument<MedicalRecordDocument>(recordB._id);
    expect(receivedRecordB?.title).toBe('Blood pressure');
    expect(receivedRecordB?.syncStatus).toBe('synced');

    // Both devices marked their own local records as synced after transfer.
    const localRecordOnA = await a.db.getDocument<MedicalRecordDocument>(recordA._id);
    expect(localRecordOnA?.syncStatus).toBe('synced');
    const localRecordOnB = await b.db.getDocument<MedicalRecordDocument>(recordB._id);
    expect(localRecordOnB?.syncStatus).toBe('synced');

    // Both devices persisted a completed sync metadata record.
    const metadataA = await a.db.findDocuments<any>({
      type: 'sync_metadata',
      syncStatus: 'completed',
    });
    const metadataB = await b.db.findDocuments<any>({
      type: 'sync_metadata',
      syncStatus: 'completed',
    });
    expect(metadataA).toHaveLength(1);
    expect(metadataB).toHaveLength(1);
    expect(metadataA[0].targetDeviceId).toBe('device-b');
    expect(metadataB[0].targetDeviceId).toBe('device-a');
  });

  it('is idempotent and deduplicates content on a second sync', async () => {
    const patientA = await addPatient(a, 'Sara', 'Ahmad');
    await addRecord(a, patientA._id, 'Chest XRay', 'Mild infection in right lung');

    const first = await a.engine.syncWithPeer('device-b');
    expect(first.sentCount).toBe(2);
    const countA = await countShareableDocs(a);
    const countB = await countShareableDocs(b);

    const second = await a.engine.syncWithPeer('device-b');
    expect(second.sentCount).toBe(0);
    expect(second.receivedCount).toBe(0);
    expect(await countShareableDocs(a)).toBe(countA);
    expect(await countShareableDocs(b)).toBe(countB);
  });

  it('does not duplicate documents both devices already have', async () => {
    const patientA = await addPatient(a, 'Sara', 'Ahmad');
    await addRecord(a, patientA._id, 'Shared note', 'Same content on both sides');
    // Copy the same documents into B's database under the same content ids.
    const docs = (await a.rawDb.allDocs({ include_docs: true })).rows
      .map((row: any) => row.doc)
      .filter((doc: any) => doc.type === 'patient' || doc.type === 'medical_record');
    for (const doc of docs) {
      const { _rev, ...withoutRev } = doc;
      await b.rawDb.put(withoutRev);
    }

    const before = await countShareableDocs(b);
    const result = await a.engine.syncWithPeer('device-b');
    expect(result.sentCount).toBe(0);
    expect(result.receivedCount).toBe(0);
    expect(await countShareableDocs(b)).toBe(before);
  });

  it('rejects when the transport fails to send', async () => {
    await addPatient(a, 'Sara', 'Ahmad');
    a.transport.failNextSend = new Error('radio off');

    await expect(a.engine.syncWithPeer('device-b')).rejects.toThrow('radio off');
    expect(a.engine.getSyncStatus().isActive).toBe(false);
    expect(a.engine.getCurrentSession()?.status).toBe('failed');
  });

  it('times out when the peer never responds', async () => {
    const [transportA, transportB] = InMemoryTransport.createPair('device-a2', 'device-b2');
    const deviceA = await createDevice('a2', transportA, { timeoutMs: 120 });
    const deviceB = await createDevice('b2', transportB);
    try {
      transportA.dropOutgoing = true;
      await expect(deviceA.engine.syncWithPeer('device-b2')).rejects.toThrow(
        /timed out/i
      );
      expect(deviceA.engine.getSyncStatus().isActive).toBe(false);
    } finally {
      deviceA.engine.dispose();
      deviceB.engine.dispose();
      await deviceA.rawDb.destroy();
      await deviceB.rawDb.destroy();
    }
  });

  it('fails the active session when the other device disconnects mid-sync', async () => {
    const [transportA, transportB] = InMemoryTransport.createPair('device-a3', 'device-b3');
    const deviceA = await createDevice('a3', transportA);
    const deviceB = await createDevice('b3', transportB);
    try {
      // Drop the initial request so the session stays open, then disconnect.
      transportA.dropOutgoing = true;
      const pending = deviceA.engine.syncWithPeer('device-b3');
      await new Promise((resolve) => setTimeout(resolve, 10));
      transportB.disconnect();
      await expect(pending).rejects.toThrow(/disconnected/i);
    } finally {
      deviceA.engine.dispose();
      deviceB.engine.dispose();
      await deviceA.rawDb.destroy();
      await deviceB.rawDb.destroy();
    }
  });
});
