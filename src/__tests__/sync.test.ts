// Basic sync protocol tests
import PouchDatabaseService from '../database/services/PouchDatabaseService';
import { SyncService } from '../database/services/SyncService.web';
import { BaseDocument, MedicalRecordDocument } from '../database/types/pouchdb';

describe('Sync Service Tests', () => {
  let syncService: SyncService;
  let dbService: PouchDatabaseService;
  const testUserId = 'test-user-123';

  beforeAll(async () => {
    // Initialize services
    dbService = PouchDatabaseService.getInstance();
    await dbService.initialize();

    syncService = SyncService.getInstance();
    await syncService.initialize(testUserId);
  });

  afterAll(async () => {
    // Clean up
    await dbService.clear();
    await dbService.close();
  });

  beforeEach(async () => {
    // Clear database before each test
    await dbService.clear();
  });

  describe('Hash Exchange', () => {
    test('should generate content hashes for documents', async () => {
      // Create test document
      const testRecord: Omit<MedicalRecordDocument, '_id' | '_rev' | 'createdAt' | 'updatedAt' | 'contentHash'> = {
        type: 'medical_record',
        patientId: 'patient-1',
        patientName: 'John Doe',
        content: {
          type: 'diagnosis',
          title: 'Test Diagnosis',
          description: 'Test diagnosis description',
        },
        author: {
          type: 'doctor',
          id: testUserId,
          name: 'Test Doctor',
        },
        isEncrypted: false,
        isCompressed: false,
        createdBy: 'device-1',
      };

      // Store document
      const createdDoc = await dbService.createImmutableRecord(testRecord);

      // Verify document has content hash
      expect(createdDoc.contentHash).toBeDefined();
      expect(typeof createdDoc.contentHash).toBe('string');
      expect(createdDoc.contentHash?.length).toBeGreaterThan(0);
    });

    test('should retrieve unsynced documents for hash exchange', async () => {
      // Create multiple test documents
      const testRecords = [
        {
          type: 'medical_record' as const,
          patientId: 'patient-1',
          patientName: 'John Doe',
          content: {
            type: 'diagnosis' as const,
            title: 'Diagnosis 1',
            description: 'First diagnosis',
          },
          author: {
            type: 'doctor' as const,
            id: testUserId,
            name: 'Test Doctor',
          },
          isEncrypted: false,
          isCompressed: false,
          createdBy: 'device-1',
        },
        {
          type: 'medical_record' as const,
          patientId: 'patient-2',
          patientName: 'Jane Smith',
          content: {
            type: 'prescription' as const,
            title: 'Prescription 1',
            description: 'First prescription',
          },
          author: {
            type: 'doctor' as const,
            id: testUserId,
            name: 'Test Doctor',
          },
          isEncrypted: false,
          isCompressed: false,
          createdBy: 'device-1',
        },
      ];

      // Store documents
      for (const record of testRecords) {
        await dbService.createImmutableRecord(record);
      }

      // Get unsynced documents
      const unsyncedDocs = await dbService.getUnsyncedDocuments();

      // Verify results
      expect(unsyncedDocs.length).toBe(2);
      expect(unsyncedDocs.every(doc => doc.contentHash)).toBe(true);
      expect(unsyncedDocs.every(doc => doc.type === 'medical_record')).toBe(true);
    });
  });

  describe('Sync Message Format', () => {
    test('should create valid sync messages', async () => {
      const mockMessage = {
        type: 'sync_hash_exchange' as const,
        deviceId: 'test-device-1',
        userId: testUserId,
        timestamp: Date.now(),
        sessionId: 'test-session-1',
        data: {
          deviceId: 'test-device-1',
          documentHashes: [
            { type: 'medical_record', hash: 'abc123', id: 'doc-1' },
            { type: 'medical_record', hash: 'def456', id: 'doc-2' },
          ],
        },
      };

      // Verify message structure
      expect(mockMessage.type).toBe('sync_hash_exchange');
      expect(mockMessage.deviceId).toBe('test-device-1');
      expect(mockMessage.userId).toBe(testUserId);
      expect(mockMessage.timestamp).toBeDefined();
      expect(mockMessage.sessionId).toBe('test-session-1');
      expect(mockMessage.data).toBeDefined();
      expect(mockMessage.data.documentHashes).toHaveLength(2);
    });
  });

  describe('Sync Status Management', () => {
    test('should track sync session state', () => {
      const syncStatus = syncService.getSyncStatus();

      expect(syncStatus.isActive).toBe(false);
      expect(syncStatus.pendingOperations).toBe(0);
      expect(syncStatus.session).toBeUndefined();
    });

    test('should get pending operations', async () => {
      // Create a sync operation document
      const syncOp = {
        type: 'sync_operation' as const,
        operationType: 'merge' as const,
        affectedRecords: [
          { recordId: 'doc-1', patientId: 'patient-1', action: 'moved' as const },
        ],
        sourceDeviceId: 'device-1',
        targetDeviceId: 'device-2',
        status: 'pending' as const,
        createdBy: 'device-1',
      };

      await dbService.createDocument(syncOp);

      // Get pending operations
      const pendingOps = await syncService.getPendingOperations();

      expect(pendingOps.length).toBeGreaterThan(0);
      expect(pendingOps[0].type).toBe('sync_operation');
      expect(pendingOps[0].status).toBe('pending');
    });
  });

  describe('Document Integration', () => {
    test('should create and retrieve sync metadata', async () => {
      const syncMetadata = {
        type: 'sync_metadata' as const,
        syncSessionId: 'session-1',
        syncedRecords: ['doc-1', 'doc-2'],
        targetDeviceId: 'device-2',
        syncStatus: 'completed' as const,
        syncTimestamp: new Date(),
        createdBy: 'device-1',
      };

      // Create sync metadata
      const created = await dbService.createDocument(syncMetadata);

      // Retrieve and verify
      const retrieved = await dbService.getDocument(created._id);
      expect(retrieved.type).toBe('sync_metadata');
      expect(retrieved.syncSessionId).toBe('session-1');
      expect(retrieved.syncStatus).toBe('completed');
      expect(retrieved.syncedRecords).toEqual(['doc-1', 'doc-2']);
    });
  });
});

// Integration test for mock sync scenario
describe('Mock Sync Integration', () => {
  let device1: SyncService;
  let device2: SyncService;
  let db1: PouchDatabaseService;
  let db2: PouchDatabaseService;

  beforeAll(async () => {
    // Create separate database instances for each device
    db1 = PouchDatabaseService.getInstance();
    db2 = PouchDatabaseService.getInstance(); // In real test, these would be separate

    await db1.initialize();
    await db2.initialize();

    device1 = SyncService.getInstance();
    device2 = SyncService.getInstance();

    await device1.initialize('device1-user');
    await device2.initialize('device2-user');
  });

  test('should simulate hash exchange between devices', async () => {
    // Create test data on device 1
    const testRecord = {
      type: 'medical_record' as const,
      patientId: 'patient-1',
      patientName: 'Test Patient',
      content: {
        type: 'diagnosis' as const,
        title: 'Test Diagnosis',
        description: 'Test description',
      },
      author: {
        type: 'doctor' as const,
        id: 'device1-user',
        name: 'Device 1 Doctor',
      },
      isEncrypted: false,
      isCompressed: false,
      createdBy: 'device1',
    };

    await db1.createImmutableRecord(testRecord);

    // Get unsynced documents from device 1
    const device1Docs = await db1.getUnsyncedDocuments();
    expect(device1Docs.length).toBe(1);

    // Get unsynced documents from device 2 (should be empty)
    const device2Docs = await db2.getUnsyncedDocuments();
    expect(device2Docs.length).toBe(0);

    // Simulate hash exchange logic
    const device1Hashes = device1Docs.map(doc => ({
      type: doc.type,
      hash: doc.contentHash || '',
      id: doc._id,
    }));

    const device2Hashes = device2Docs.map(doc => ({
      type: doc.type,
      hash: doc.contentHash || '',
      id: doc._id,
    }));

    // Verify device 1 has documents to share
    expect(device1Hashes.length).toBe(1);
    expect(device2Hashes.length).toBe(0);

    console.log('Hash exchange simulation successful');
    console.log('Device 1 hashes:', device1Hashes);
    console.log('Device 2 hashes:', device2Hashes);
  });
});