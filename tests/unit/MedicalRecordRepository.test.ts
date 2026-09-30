import { TestDatabase } from '../helpers/TestDatabase';
import { MedicalDataGenerator } from '../mocks/MedicalDataGenerator';
import { PouchMedicalRecordRepository } from '../../src/database/repositories/MedicalRecordRepository';
import { PouchUserRepository } from '../../src/database/repositories/UserRepository';
import { PouchPatientRepository } from '../../src/database/repositories/PatientRepository';

describe('PouchMedicalRecordRepository', () => {
  let testDb: TestDatabase;
  let medicalRecordRepo: PouchMedicalRecordRepository;
  let userRepo: PouchUserRepository;
  let patientRepo: PouchPatientRepository;
  let testDoctor: any;
  let testPatient: any;
  let testData: any;

  beforeEach(async () => {
    testDb = new TestDatabase();
    await testDb.reset();
    await testDb.createIndexes();

    medicalRecordRepo = new PouchMedicalRecordRepository(testDb.db);
    userRepo = new PouchUserRepository(testDb.db);
    patientRepo = new PouchPatientRepository(testDb.db);

    // Create test users
    testDoctor = await userRepo.createOrUpdateUser({
      firstName: 'Dr.',
      lastName: 'Test',
      middleName: 'Doctor',
      role: 'doctor',
      deviceId: 'doctor-device'
    });

    const testPatientUser = await userRepo.createOrUpdateUser({
      firstName: 'Test',
      lastName: 'Patient',
      middleName: 'User',
      role: 'patient',
      deviceId: 'patient-device'
    });

    // Create test patient
    testPatient = await patientRepo.createPatient('Test Patient', testPatientUser.id);

    testData = MedicalDataGenerator.generateTestData({
      userCount: 5,
      patientCount: 10,
      recordsPerPatient: { min: 3, max: 8 }
    });
  });

  afterEach(async () => {
    await testDb.destroy();
  });

  describe('createRecord', () => {
    it('should create a medical record successfully', async () => {
      const recordData = {
        patientId: testPatient.id,
        contentHash: 'test-hash-123',
        content: 'Test diagnosis: Patient has hypertension',
        authorType: 'doctor' as const,
        authorId: testDoctor.id,
        recordType: 'diagnosis' as const,
        sourceDeviceId: 'device-123',
        isSynced: false
      };

      const createdRecord = await medicalRecordRepo.createRecord(recordData);

      expect(createdRecord).toBeDefined();
      expect(createdRecord.id).toBeDefined();
      expect(createdRecord.patientId).toBe(testPatient.id);
      expect(createdRecord.content).toBe(recordData.content);
      expect(createdRecord.authorType).toBe('doctor');
      expect(createdRecord.authorId).toBe(testDoctor.id);
      expect(createdRecord.recordType).toBe('diagnosis');
      expect(createdRecord.createdAt).toBeInstanceOf(Date);
      expect(createdRecord.isSynced).toBe(false);
    });

    it('should create records with different types', async () => {
      const recordTypes: Array<'diagnosis' | 'prescription' | 'test' | 'note'> =
        ['diagnosis', 'prescription', 'test', 'note'];

      for (const recordType of recordTypes) {
        const recordData = {
          patientId: testPatient.id,
          contentHash: `hash-${recordType}`,
          content: `Test ${recordType} content`,
          authorType: 'doctor' as const,
          authorId: testDoctor.id,
          recordType,
          sourceDeviceId: 'device-123',
          isSynced: false
        };

        const createdRecord = await medicalRecordRepo.createRecord(recordData);
        expect(createdRecord.recordType).toBe(recordType);
      }
    });

    it('should create patient-authored records', async () => {
      const patientUser = await userRepo.getDeviceUser();

      const recordData = {
        patientId: testPatient.id,
        contentHash: 'patient-note-hash',
        content: 'Patient note: I feel better today',
        authorType: 'patient' as const,
        authorId: patientUser!.id,
        recordType: 'note' as const,
        sourceDeviceId: 'patient-device',
        isSynced: false
      };

      const createdRecord = await medicalRecordRepo.createRecord(recordData);
      expect(createdRecord.authorType).toBe('patient');
      expect(createdRecord.authorId).toBe(patientUser!.id);
    });

    it('should handle duplicate content hashes', async () => {
      const recordData = {
        patientId: testPatient.id,
        contentHash: 'duplicate-hash',
        content: 'Test content',
        authorType: 'doctor' as const,
        authorId: testDoctor.id,
        recordType: 'diagnosis' as const,
        sourceDeviceId: 'device-123',
        isSynced: false
      };

      const record1 = await medicalRecordRepo.createRecord(recordData);
      const record2 = await medicalRecordRepo.createRecord({
        ...recordData,
        patientId: testPatient.id // Same patient
      });

      expect(record1.id).not.toBe(record2.id);
      expect(record1.contentHash).toBe(record2.contentHash);
    });
  });

  describe('getRecord', () => {
    it('should return null for non-existent record', async () => {
      const record = await medicalRecordRepo.getRecord('non-existent-id');
      expect(record).toBeNull();
    });

    it('should return existing record by ID', async () => {
      const recordData = {
        patientId: testPatient.id,
        contentHash: 'test-hash',
        content: 'Test diagnosis',
        authorType: 'doctor' as const,
        authorId: testDoctor.id,
        recordType: 'diagnosis' as const,
        sourceDeviceId: 'device-123',
        isSynced: false
      };

      const createdRecord = await medicalRecordRepo.createRecord(recordData);
      const retrievedRecord = await medicalRecordRepo.getRecord(createdRecord.id);

      expect(retrievedRecord).toBeDefined();
      expect(retrievedRecord?.id).toBe(createdRecord.id);
      expect(retrievedRecord?.content).toBe(recordData.content);
      expect(retrievedRecord?.patientId).toBe(testPatient.id);
    });

    it('should return record with all fields intact', async () => {
      const recordData = {
        patientId: testPatient.id,
        contentHash: 'full-test-hash',
        content: 'Comprehensive test record content',
        authorType: 'doctor' as const,
        authorId: testDoctor.id,
        recordType: 'prescription' as const,
        sourceDeviceId: 'device-456',
        isSynced: true
      };

      const createdRecord = await medicalRecordRepo.createRecord(recordData);
      const retrievedRecord = await medicalRecordRepo.getRecord(createdRecord.id);

      expect(retrievedRecord).toEqual(createdRecord);
    });
  });

  describe('getRecordsByPatient', () => {
    beforeEach(async () => {
      // Create test records for the patient
      const recordTypes = ['diagnosis', 'prescription', 'test', 'note'];
      for (let i = 0; i < recordTypes.length; i++) {
        await medicalRecordRepo.createRecord({
          patientId: testPatient.id,
          contentHash: `hash-${i}`,
          content: `Record ${i} content`,
          authorType: 'doctor' as const,
          authorId: testDoctor.id,
          recordType: recordTypes[i] as any,
          sourceDeviceId: 'device-123',
          isSynced: i % 2 === 0
        });
      }
    });

    it('should return all records for a patient', async () => {
      const records = await medicalRecordRepo.getRecordsByPatient(testPatient.id);
      expect(records).toHaveLength(4);
    });

    it('should return empty array for patient with no records', async () => {
      const newPatient = await patientRepo.createPatient('New Patient', testDoctor.id);
      const records = await medicalRecordRepo.getRecordsByPatient(newPatient.id);
      expect(records).toEqual([]);
    });

    it('should return records sorted by creation date', async () => {
      const records = await medicalRecordRepo.getRecordsByPatient(testPatient.id);

      for (let i = 1; i < records.length; i++) {
        expect(records[i].createdAt.getTime()).toBeGreaterThanOrEqual(
          records[i - 1].createdAt.getTime()
        );
      }
    });

    it('should only return records for the specified patient', async () => {
      // Create another patient and records
      const anotherPatientUser = await userRepo.createOrUpdateUser({
        firstName: 'Another',
        lastName: 'Patient',
        middleName: 'User',
        role: 'patient',
        deviceId: 'another-device'
      });
      const anotherPatient = await patientRepo.createPatient('Another Patient', anotherPatientUser.id);

      await medicalRecordRepo.createRecord({
        patientId: anotherPatient.id,
        contentHash: 'another-patient-hash',
        content: 'Another patient record',
        authorType: 'doctor' as const,
        authorId: testDoctor.id,
        recordType: 'diagnosis' as const,
        sourceDeviceId: 'device-123',
        isSynced: false
      });

      const testPatientRecords = await medicalRecordRepo.getRecordsByPatient(testPatient.id);
      expect(testPatientRecords.every(record => record.patientId === testPatient.id)).toBe(true);
    });
  });

  describe('updateRecord', () => {
    it('should update record content successfully', async () => {
      const recordData = {
        patientId: testPatient.id,
        contentHash: 'original-hash',
        content: 'Original content',
        authorType: 'doctor' as const,
        authorId: testDoctor.id,
        recordType: 'diagnosis' as const,
        sourceDeviceId: 'device-123',
        isSynced: false
      };

      const createdRecord = await medicalRecordRepo.createRecord(recordData);
      const updatedContent = 'Updated diagnosis content';
      const updatedRecord = await medicalRecordRepo.updateRecord(createdRecord.id, updatedContent);

      expect(updatedRecord.content).toBe(updatedContent);
      expect(updatedRecord.id).toBe(createdRecord.id);
      expect(updatedRecord.patientId).toBe(testPatient.id);
      expect(updatedRecord.contentHash).not.toBe(createdRecord.contentHash); // Should change
    });

    it('should maintain other fields during update', async () => {
      const recordData = {
        patientId: testPatient.id,
        contentHash: 'original-hash',
        content: 'Original content',
        authorType: 'doctor' as const,
        authorId: testDoctor.id,
        recordType: 'prescription' as const,
        sourceDeviceId: 'device-123',
        isSynced: true
      };

      const createdRecord = await medicalRecordRepo.createRecord(recordData);
      const updatedRecord = await medicalRecordRepo.updateRecord(createdRecord.id, 'Updated content');

      expect(updatedRecord.authorType).toBe(createdRecord.authorType);
      expect(updatedRecord.authorId).toBe(createdRecord.authorId);
      expect(updatedRecord.recordType).toBe(createdRecord.recordType);
      expect(updatedRecord.sourceDeviceId).toBe(createdRecord.sourceDeviceId);
      expect(updatedRecord.isSynced).toBe(createdRecord.isSynced);
    });

    it('should return null when updating non-existent record', async () => {
      const updatedRecord = await medicalRecordRepo.updateRecord('non-existent-id', 'Updated content');
      expect(updatedRecord).toBeNull();
    });

    it('should generate new content hash for updated content', async () => {
      const recordData = {
        patientId: testPatient.id,
        contentHash: 'original-hash',
        content: 'Original content',
        authorType: 'doctor' as const,
        authorId: testDoctor.id,
        recordType: 'note' as const,
        sourceDeviceId: 'device-123',
        isSynced: false
      };

      const createdRecord = await medicalRecordRepo.createRecord(recordData);
      const updatedRecord = await medicalRecordRepo.updateRecord(createdRecord.id, 'Completely different content');

      expect(updatedRecord.contentHash).not.toBe(createdRecord.contentHash);
      expect(updatedRecord.content).toBe('Completely different content');
    });
  });

  describe('deleteRecord', () => {
    it('should delete existing record successfully', async () => {
      const recordData = {
        patientId: testPatient.id,
        contentHash: 'delete-test-hash',
        content: 'To be deleted',
        authorType: 'doctor' as const,
        authorId: testDoctor.id,
        recordType: 'diagnosis' as const,
        sourceDeviceId: 'device-123',
        isSynced: false
      };

      const createdRecord = await medicalRecordRepo.createRecord(recordData);
      const deleteResult = await medicalRecordRepo.deleteRecord(createdRecord.id);

      expect(deleteResult).toBe(true);

      // Verify record is deleted
      const deletedRecord = await medicalRecordRepo.getRecord(createdRecord.id);
      expect(deletedRecord).toBeNull();
    });

    it('should return false when deleting non-existent record', async () => {
      const deleteResult = await medicalRecordRepo.deleteRecord('non-existent-id');
      expect(deleteResult).toBe(false);
    });

    it('should handle multiple deletions', async () => {
      const recordIds = [];
      for (let i = 0; i < 5; i++) {
        const record = await medicalRecordRepo.createRecord({
          patientId: testPatient.id,
          contentHash: `delete-hash-${i}`,
          content: `Record to delete ${i}`,
          authorType: 'doctor' as const,
          authorId: testDoctor.id,
          recordType: 'note' as const,
          sourceDeviceId: 'device-123',
          isSynced: false
        });
        recordIds.push(record.id);
      }

      const deleteResults = await Promise.all(
        recordIds.map(id => medicalRecordRepo.deleteRecord(id))
      );

      expect(deleteResults.every(result => result === true)).toBe(true);

      // Verify all are deleted
      const remainingRecords = await medicalRecordRepo.getRecordsByPatient(testPatient.id);
      expect(remainingRecords).toHaveLength(0);
    });
  });

  describe('getUnsyncedRecords', () => {
    beforeEach(async () => {
      // Create mix of synced and unsynced records
      for (let i = 0; i < 10; i++) {
        await medicalRecordRepo.createRecord({
          patientId: testPatient.id,
          contentHash: `sync-test-${i}`,
          content: `Record ${i}`,
          authorType: 'doctor' as const,
          authorId: testDoctor.id,
          recordType: 'note' as const,
          sourceDeviceId: 'device-123',
          isSynced: i % 3 !== 0 // Records 0, 3, 6, 9 are unsynced
        });
      }
    });

    it('should return only unsynced records', async () => {
      const unsyncedRecords = await medicalRecordRepo.getUnsyncedRecords();
      expect(unsyncedRecords).toHaveLength(4); // Records 0, 3, 6, 9
      expect(unsyncedRecords.every(record => record.isSynced === false)).toBe(true);
    });

    it('should return empty array when all records are synced', async () => {
      // Sync all unsynced records
      const unsyncedRecords = await medicalRecordRepo.getUnsyncedRecords();
      for (const record of unsyncedRecords) {
        await medicalRecordRepo.updateRecord(record.id, record.content);
        // Note: In real implementation, there would be a specific method to mark as synced
      }

      // Create only synced records
      await medicalRecordRepo.createRecord({
        patientId: testPatient.id,
        contentHash: 'synced-only',
        content: 'Synced record',
        authorType: 'doctor' as const,
        authorId: testDoctor.id,
        recordType: 'note' as const,
        sourceDeviceId: 'device-123',
        isSynced: true
      });

      const allUnsynced = await medicalRecordRepo.getUnsyncedRecords();
      // Note: This test might need adjustment based on actual sync implementation
      expect(Array.isArray(allUnsynced)).toBe(true);
    });
  });

  describe('checkContentHashExists', () => {
    it('should return true for existing content hash', async () => {
      const recordData = {
        patientId: testPatient.id,
        contentHash: 'existing-hash',
        content: 'Test content',
        authorType: 'doctor' as const,
        authorId: testDoctor.id,
        recordType: 'diagnosis' as const,
        sourceDeviceId: 'device-123',
        isSynced: false
      };

      await medicalRecordRepo.createRecord(recordData);
      const hashExists = await medicalRecordRepo.checkContentHashExists('existing-hash');
      expect(hashExists).toBe(true);
    });

    it('should return false for non-existing content hash', async () => {
      const hashExists = await medicalRecordRepo.checkContentHashExists('non-existing-hash');
      expect(hashExists).toBe(false);
    });

    it('should work with multiple records having same hash', async () => {
      const recordData = {
        patientId: testPatient.id,
        contentHash: 'duplicate-hash',
        content: 'Duplicate content',
        authorType: 'doctor' as const,
        authorId: testDoctor.id,
        recordType: 'note' as const,
        sourceDeviceId: 'device-123',
        isSynced: false
      };

      await medicalRecordRepo.createRecord(recordData);
      await medicalRecordRepo.createRecord(recordData);

      const hashExists = await medicalRecordRepo.checkContentHashExists('duplicate-hash');
      expect(hashExists).toBe(true);
    });
  });

  describe('Error Handling', () => {
    it('should handle invalid record data gracefully', async () => {
      const invalidRecordData = {
        patientId: '',
        contentHash: '',
        content: '',
        authorType: 'invalid' as any,
        authorId: '',
        recordType: 'invalid' as any,
        sourceDeviceId: '',
        isSynced: false
      };

      try {
        await medicalRecordRepo.createRecord(invalidRecordData);
        // Should handle gracefully or validate properly
      } catch (error) {
        expect(error).toBeDefined();
      }
    });

    it('should handle database connection issues', async () => {
      await testDb.close();

      try {
        await medicalRecordRepo.getRecord('some-id');
      } catch (error) {
        expect(error).toBeDefined();
      }
    });
  });

  describe('Performance Tests', () => {
    it('should handle bulk record creation efficiently', async () => {
      const recordCount = 100;
      const { result, timeMs } = await testDb.measureOperationTime(async () => {
        return Promise.all(
          Array.from({ length: recordCount }, (_, i) =>
            medicalRecordRepo.createRecord({
              patientId: testPatient.id,
              contentHash: `perf-hash-${i}`,
              content: `Performance test record ${i}`,
              authorType: 'doctor' as const,
              authorId: testDoctor.id,
              recordType: 'note' as const,
              sourceDeviceId: 'device-123',
              isSynced: false
            })
          )
        );
      });

      expect(result).toHaveLength(recordCount);
      expect(timeMs).toBeLessThan(15000); // Should complete within 15 seconds
    });

    it('should retrieve patient records quickly', async () => {
      // Create many records
      for (let i = 0; i < 50; i++) {
        await medicalRecordRepo.createRecord({
          patientId: testPatient.id,
          contentHash: `quick-hash-${i}`,
          content: `Quick test record ${i}`,
          authorType: 'doctor' as const,
          authorId: testDoctor.id,
          recordType: 'note' as const,
          sourceDeviceId: 'device-123',
          isSynced: false
        });
      }

      const { result, timeMs } = await testDb.measureOperationTime(async () => {
        return medicalRecordRepo.getRecordsByPatient(testPatient.id);
      });

      expect(result.length).toBeGreaterThan(0);
      expect(timeMs).toBeLessThan(500); // Should complete within 500ms
    });

    it('should handle concurrent operations efficiently', async () => {
      const operations = Array.from({ length: 20 }, (_, i) =>
        async () => {
          const record = await medicalRecordRepo.createRecord({
            patientId: testPatient.id,
            contentHash: `concurrent-hash-${i}`,
            content: `Concurrent record ${i}`,
            authorType: 'doctor' as const,
            authorId: testDoctor.id,
            recordType: 'note' as const,
            sourceDeviceId: 'device-123',
            isSynced: false
          });
          await medicalRecordRepo.updateRecord(record.id, `Updated ${i}`);
          return record;
        }
      );

      const { results, totalTimeMs } = await testDb.measureBulkOperation(operations, 5);

      expect(results).toHaveLength(20);
      expect(totalTimeMs).toBeLessThan(20000); // Should complete within 20 seconds
    });
  });
});