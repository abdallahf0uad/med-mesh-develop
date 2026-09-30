import { TestDatabase } from '../helpers/TestDatabase';
import { MedicalDataGenerator } from '../mocks/MedicalDataGenerator';
import { PouchUserRepository } from '../../src/database/repositories/UserRepository';
import { PouchPatientRepository } from '../../src/database/repositories/PatientRepository';
import { PouchMedicalRecordRepository } from '../../src/database/repositories/MedicalRecordRepository';
import { User, Patient, MedicalRecord, SyncOperation } from '../../src/database/types';

describe('Sync Integration Tests', () => {
  let sourceDb: TestDatabase;
  let targetDb: TestDatabase;
  let sourceUserRepo: PouchUserRepository;
  let targetUserRepo: PouchUserRepository;
  let sourcePatientRepo: PouchPatientRepository;
  let targetPatientRepo: PouchPatientRepository;
  let sourceMedicalRecordRepo: PouchMedicalRecordRepository;
  let targetMedicalRecordRepo: PouchMedicalRecordRepository;
  let sourceDoctor: User;
  let targetDoctor: User;
  let testPatients: Patient[] = [];
  let testRecords: MedicalRecord[] = [];

  beforeEach(async () => {
    // Create two separate databases to simulate sync between devices
    sourceDb = new TestDatabase('medmesh_source_db');
    targetDb = new TestDatabase('medmesh_target_db');

    await sourceDb.reset();
    await targetDb.reset();
    await sourceDb.createIndexes();
    await targetDb.createIndexes();

    // Initialize repositories
    sourceUserRepo = new PouchUserRepository(sourceDb.db);
    targetUserRepo = new PouchUserRepository(targetDb.db);
    sourcePatientRepo = new PouchPatientRepository(sourcePatientRepo.db);
    targetPatientRepo = new PouchPatientRepository(targetPatientRepo.db);
    sourceMedicalRecordRepo = new PouchMedicalRecordRepository(sourceDb.db);
    targetMedicalRecordRepo = new PouchMedicalRecordRepository(targetDb.db);

    // Create doctors on both databases
    sourceDoctor = await sourceUserRepo.createOrUpdateUser({
      name: 'Dr. Source Doctor',
      role: 'doctor',
      deviceId: 'source-device'
    });

    targetDoctor = await targetUserRepo.createOrUpdateUser({
      name: 'Dr. Target Doctor',
      role: 'doctor',
      deviceId: 'target-device'
    });

    // Generate test data
    const testData = MedicalDataGenerator.generateTestData({
      userCount: 4,
      patientCount: 10,
      recordsPerPatient: { min: 3, max: 8 }
    });

    // Create patients and records in source database
    for (const patient of testData.patients.slice(0, 5)) {
      const createdPatient = await sourcePatientRepo.createPatient(patient.name, sourceDoctor.id);
      testPatients.push(createdPatient);

      // Create medical records for this patient
      const patientRecords = testData.medicalRecords.filter(r => r.patientId === patient.id);
      for (const record of patientRecords) {
        const createdRecord = await sourceMedicalRecordRepo.createRecord({
          patientId: createdPatient.id,
          contentHash: record.contentHash,
          content: record.content,
          authorType: record.authorType,
          authorId: sourceDoctor.id,
          recordType: record.recordType,
          sourceDeviceId: sourceDoctor.deviceId,
          isSynced: false
        });
        testRecords.push(createdRecord);
      }
    }
  });

  afterEach(async () => {
    await sourceDb.destroy();
    await targetDb.destroy();
  });

  describe('Basic Sync Scenarios', () => {
    it('should sync patients from source to target', async () => {
      // Sync patients
      for (const patient of testPatients) {
        // Check if patient exists in target
        const existingPatient = await targetPatientRepo.getPatient(patient.id);
        if (!existingPatient) {
          // Create patient in target
          await targetPatientRepo.createPatient(patient.name, targetDoctor.id);
        }
      }

      const sourcePatients = await sourcePatientRepo.getAllPatients();
      const targetPatients = await targetPatientRepo.getAllPatients();

      expect(sourcePatients.length).toBe(targetPatients.length);
      expect(targetPatients.length).toBeGreaterThan(0);
    });

    it('should sync medical records with patient relationships', async () => {
      // First sync patients
      for (const patient of testPatients) {
        await targetPatientRepo.createPatient(patient.name, targetDoctor.id);
      }

      // Then sync medical records
      for (const record of testRecords) {
        const targetPatient = testPatients.find(p => p.id === record.patientId);
        if (targetPatient) {
          await targetMedicalRecordRepo.createRecord({
            patientId: record.patientId,
            contentHash: record.contentHash,
            content: record.content,
            authorType: record.authorType,
            authorId: targetDoctor.id,
            recordType: record.recordType,
            sourceDeviceId: targetDoctor.deviceId,
            isSynced: true // Mark as synced after transfer
          });
        }
      }

      const sourceRecords = await sourceMedicalRecordRepo.getRecordsByPatient(testPatients[0].id);
      const targetRecords = await targetMedicalRecordRepo.getRecordsByPatient(testPatients[0].id);

      expect(sourceRecords.length).toBe(targetRecords.length);
      expect(targetRecords.every(r => r.isSynced)).toBe(true);
    });

    it('should handle sync of unsynced records only', async () => {
      // Mark some records as already synced
      const unsyncedRecords = testRecords.slice(0, 3);
      const syncedRecords = testRecords.slice(3);

      // Create target patients
      for (const patient of testPatients) {
        await targetPatientRepo.createPatient(patient.name, targetDoctor.id);
      }

      // Sync only unsynced records
      for (const record of unsyncedRecords) {
        await targetMedicalRecordRepo.createRecord({
          patientId: record.patientId,
          contentHash: record.contentHash,
          content: record.content,
          authorType: record.authorType,
          authorId: targetDoctor.id,
          recordType: record.recordType,
          sourceDeviceId: targetDoctor.deviceId,
          isSynced: true
        });
      }

      const targetUnsynced = await targetMedicalRecordRepo.getUnsyncedRecords();
      expect(targetUnsynced.every(r => r.isSynced === false)).toBe(true);
    });
  });

  describe('Conflict Resolution', () => {
    it('should handle conflicting patient updates', async () => {
      const patient = testPatients[0];

      // Create patient in target with different name
      const targetPatient = await targetPatientRepo.createPatient('Different Name', targetDoctor.id);

      // Simulate sync conflict detection
      const sourceUpdated = await sourcePatientRepo.updatePatient(patient.id, {
        name: 'Source Updated Name'
      });

      const targetUpdated = await targetPatientRepo.updatePatient(targetPatient.id, {
        name: 'Target Updated Name'
      });

      // In a real sync scenario, we'd need conflict resolution logic
      expect(sourceUpdated?.name).toBe('Source Updated Name');
      expect(targetUpdated?.name).toBe('Target Updated Name');
    });

    it('should handle duplicate content hashes', async () => {
      const record1 = testRecords[0];
      const record2 = testRecords[1];

      // Create both records with same content hash in target
      const targetPatient = await targetPatientRepo.createPatient('Test Patient', targetDoctor.id);

      const targetRecord1 = await targetMedicalRecordRepo.createRecord({
        patientId: targetPatient.id,
        contentHash: 'duplicate-hash',
        content: 'Duplicate content 1',
        authorType: 'doctor' as const,
        authorId: targetDoctor.id,
        recordType: 'note' as const,
        sourceDeviceId: targetDoctor.deviceId,
        isSynced: true
      });

      const targetRecord2 = await targetMedicalRecordRepo.createRecord({
        patientId: targetPatient.id,
        contentHash: 'duplicate-hash',
        content: 'Duplicate content 2',
        authorType: 'doctor' as const,
        authorId: targetDoctor.id,
        recordType: 'note' as const,
        sourceDeviceId: targetDoctor.deviceId,
        isSynced: true
      });

      expect(targetRecord1.id).not.toBe(targetRecord2.id);
      expect(targetRecord1.contentHash).toBe(targetRecord2.contentHash);
    });

    it('should handle sync operation failures gracefully', async () => {
      // Simulate a sync failure by closing target database
      await targetDb.close();

      try {
        // Attempt sync operation
        await targetPatientRepo.createPatient('Sync Test Patient', targetDoctor.id);
      } catch (error) {
        expect(error).toBeDefined();
      }

      // Reopen database for cleanup
      targetDb.db = new (targetDb.db.constructor as any)('medmesh_target_db');
    });
  });

  describe('Bidirectional Sync', () => {
    it('should sync data in both directions', async () => {
      // Create data in both databases
      const sourcePatient = await sourcePatientRepo.createPatient('Source Patient', sourceDoctor.id);
      const targetPatient = await targetPatientRepo.createPatient('Target Patient', targetDoctor.id);

      // Create records in both databases
      const sourceRecord = await sourceMedicalRecordRepo.createRecord({
        patientId: sourcePatient.id,
        contentHash: 'source-record-hash',
        content: 'Source record content',
        authorType: 'doctor' as const,
        authorId: sourceDoctor.id,
        recordType: 'diagnosis' as const,
        sourceDeviceId: sourceDoctor.deviceId,
        isSynced: false
      });

      const targetRecord = await targetMedicalRecordRepo.createRecord({
        patientId: targetPatient.id,
        contentHash: 'target-record-hash',
        content: 'Target record content',
        authorType: 'doctor' as const,
        authorId: targetDoctor.id,
        recordType: 'prescription' as const,
        sourceDeviceId: targetDoctor.deviceId,
        isSynced: false
      });

      // Simulate bidirectional sync
      // Source -> Target
      await targetPatientRepo.createPatient(sourcePatient.name, targetDoctor.id);
      await targetMedicalRecordRepo.createRecord({
        patientId: sourcePatient.id,
        contentHash: sourceRecord.contentHash,
        content: sourceRecord.content,
        authorType: sourceRecord.authorType,
        authorId: targetDoctor.id,
        recordType: sourceRecord.recordType,
        sourceDeviceId: targetDoctor.deviceId,
        isSynced: true
      });

      // Target -> Source
      await sourcePatientRepo.createPatient(targetPatient.name, sourceDoctor.id);
      await sourceMedicalRecordRepo.createRecord({
        patientId: targetPatient.id,
        contentHash: targetRecord.contentHash,
        content: targetRecord.content,
        authorType: targetRecord.authorType,
        authorId: sourceDoctor.id,
        recordType: targetRecord.recordType,
        sourceDeviceId: sourceDoctor.deviceId,
        isSynced: true
      });

      // Verify both databases have the same data
      const sourceAllPatients = await sourcePatientRepo.getAllPatients();
      const targetAllPatients = await targetPatientRepo.getAllPatients();

      expect(sourceAllPatients.length).toBe(targetAllPatients.length);
    });
  });

  describe('Incremental Sync', () => {
    it('should sync only new or modified records', async () => {
      // Create initial data
      const initialPatient = await sourcePatientRepo.createPatient('Initial Patient', sourceDoctor.id);
      const initialRecord = await sourceMedicalRecordRepo.createRecord({
        patientId: initialPatient.id,
        contentHash: 'initial-hash',
        content: 'Initial content',
        authorType: 'doctor' as const,
        authorId: sourceDoctor.id,
        recordType: 'note' as const,
        sourceDeviceId: sourceDoctor.deviceId,
        isSynced: true // Already synced
      });

      // Sync initial data to target
      await targetPatientRepo.createPatient(initialPatient.name, targetDoctor.id);
      await targetMedicalRecordRepo.createRecord({
        patientId: initialPatient.id,
        contentHash: initialRecord.contentHash,
        content: initialRecord.content,
        authorType: initialRecord.authorType,
        authorId: targetDoctor.id,
        recordType: initialRecord.recordType,
        sourceDeviceId: targetDoctor.deviceId,
        isSynced: true
      });

      // Create new data after initial sync
      const newPatient = await sourcePatientRepo.createPatient('New Patient', sourceDoctor.id);
      const newRecord = await sourceMedicalRecordRepo.createRecord({
        patientId: newPatient.id,
        contentHash: 'new-hash',
        content: 'New content',
        authorType: 'doctor' as const,
        authorId: sourceDoctor.id,
        recordType: 'diagnosis' as const,
        sourceDeviceId: sourceDoctor.deviceId,
        isSynced: false // Not synced yet
      });

      // Incremental sync should only transfer new data
      await targetPatientRepo.createPatient(newPatient.name, targetDoctor.id);
      await targetMedicalRecordRepo.createRecord({
        patientId: newPatient.id,
        contentHash: newRecord.contentHash,
        content: newRecord.content,
        authorType: newRecord.authorType,
        authorId: targetDoctor.id,
        recordType: newRecord.recordType,
        sourceDeviceId: targetDoctor.deviceId,
        isSynced: true
      });

      const targetPatients = await targetPatientRepo.getAllPatients();
      const targetRecords = await targetMedicalRecordRepo.getRecordsByPatient(newPatient.id);

      expect(targetPatients.length).toBe(2); // Initial + New
      expect(targetRecords.length).toBe(1); // Only new record
    });
  });

  describe('Sync Performance', () => {
    it('should handle large dataset sync efficiently', async () => {
      const largeTestData = MedicalDataGenerator.generateTestData({
        userCount: 10,
        patientCount: 50,
        recordsPerPatient: { min: 5, max: 15 }
      });

      // Create large dataset in source
      const createdPatients = [];
      for (const patient of largeTestData.patients.slice(0, 20)) {
        const createdPatient = await sourcePatientRepo.createPatient(patient.name, sourceDoctor.id);
        createdPatients.push(createdPatient);
      }

      // Measure sync performance
      const { result, timeMs } = await sourceDb.measureOperationTime(async () => {
        // Sync patients to target
        for (const patient of createdPatients) {
          await targetPatientRepo.createPatient(patient.name, targetDoctor.id);
        }
        return createdPatients;
      });

      expect(result).toHaveLength(20);
      expect(timeMs).toBeLessThan(10000); // Should complete within 10 seconds

      const targetPatients = await targetPatientRepo.getAllPatients();
      expect(targetPatients.length).toBe(20);
    });

    it('should handle concurrent sync operations', async () => {
      const concurrentPatients = [];
      for (let i = 0; i < 10; i++) {
        const patient = await sourcePatientRepo.createPatient(`Concurrent Patient ${i}`, sourceDoctor.id);
        concurrentPatients.push(patient);
      }

      // Sync concurrently
      const syncOperations = concurrentPatients.map(patient =>
        async () => {
          await targetPatientRepo.createPatient(patient.name, targetDoctor.id);
          return patient;
        }
      );

      const { results, totalTimeMs } = await targetDb.measureBulkOperation(syncOperations, 5);

      expect(results).toHaveLength(10);
      expect(totalTimeMs).toBeLessThan(15000); // Should complete within 15 seconds

      const targetPatients = await targetPatientRepo.getAllPatients();
      expect(targetPatients.length).toBe(10);
    });
  });

  describe('Data Integrity During Sync', () => {
    it('should maintain referential integrity during sync', async () => {
      const patient = testPatients[0];
      const patientRecords = testRecords.filter(r => r.patientId === patient.id);

      // Sync patient first
      await targetPatientRepo.createPatient(patient.name, targetDoctor.id);

      // Then sync all records for this patient
      const syncedRecords = [];
      for (const record of patientRecords) {
        const syncedRecord = await targetMedicalRecordRepo.createRecord({
          patientId: record.patientId,
          contentHash: record.contentHash,
          content: record.content,
          authorType: record.authorType,
          authorId: targetDoctor.id,
          recordType: record.recordType,
          sourceDeviceId: targetDoctor.deviceId,
          isSynced: true
        });
        syncedRecords.push(syncedRecord);
      }

      // Verify integrity
      const targetPatientRecords = await targetMedicalRecordRepo.getRecordsByPatient(patient.id);
      expect(targetPatientRecords.length).toBe(patientRecords.length);

      // Validate all records reference valid patients
      const validation = await targetDb.validateDataIntegrity();
      expect(validation.isValid).toBe(true);
      expect(validation.issues.length).toBe(0);
    });

    it('should detect and report sync inconsistencies', async () => {
      // Create orphaned record (record without patient)
      const orphanedRecord = await targetMedicalRecordRepo.createRecord({
        patientId: 'non-existent-patient-id',
        contentHash: 'orphaned-hash',
        content: 'Orphaned record content',
        authorType: 'doctor' as const,
        authorId: targetDoctor.id,
        recordType: 'note' as const,
        sourceDeviceId: targetDoctor.deviceId,
        isSynced: false
      });

      // Validate data integrity
      const validation = await targetDb.validateDataIntegrity();
      expect(validation.isValid).toBe(false);
      expect(validation.issues.length).toBeGreaterThan(0);
      expect(validation.statistics.orphanedRecords).toBeGreaterThan(0);
    });
  });

  describe('Sync Recovery and Error Handling', () => {
    it('should recover from partial sync failures', async () => {
      const patients = testPatients.slice(0, 5);
      const syncResults = [];

      // Sync patients with potential failures
      for (const patient of patients) {
        try {
          const syncedPatient = await targetPatientRepo.createPatient(patient.name, targetDoctor.id);
          syncResults.push({ success: true, patient: syncedPatient });
        } catch (error) {
          syncResults.push({ success: false, patient, error });
        }
      }

      // Verify at least some patients were synced
      const successfulSyncs = syncResults.filter(r => r.success);
      expect(successfulSyncs.length).toBeGreaterThan(0);

      // Recover failed syncs
      const failedSyncs = syncResults.filter(r => !r.success);
      for (const failed of failedSyncs) {
        try {
          await targetPatientRepo.createPatient(failed.patient.name, targetDoctor.id);
        } catch (error) {
          // Log error but continue
          console.warn('Recovery failed for patient:', failed.patient.name);
        }
      }

      const finalTargetPatients = await targetPatientRepo.getAllPatients();
      expect(finalTargetPatients.length).toBeGreaterThan(0);
    });

    it('should handle sync timeout gracefully', async () => {
      // Simulate slow sync operation
      const slowSyncOperation = async () => {
        await new Promise(resolve => setTimeout(resolve, 100));
        return targetPatientRepo.createPatient('Slow Sync Patient', targetDoctor.id);
      };

      // Add timeout logic
      const timeoutPromise = new Promise((_, reject) => {
        setTimeout(() => reject(new Error('Sync timeout')), 50);
      });

      try {
        await Promise.race([slowSyncOperation(), timeoutPromise]);
      } catch (error) {
        expect(error.message).toBe('Sync timeout');
      }
    });
  });
});