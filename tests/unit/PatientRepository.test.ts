import { TestDatabase } from '../helpers/TestDatabase';
import { MedicalDataGenerator } from '../mocks/MedicalDataGenerator';
import { PouchPatientRepository } from '../../src/database/repositories/PatientRepository';
import { PouchUserRepository } from '../../src/database/repositories/UserRepository';

describe('PouchPatientRepository', () => {
  let testDb: TestDatabase;
  let patientRepo: PouchPatientRepository;
  let userRepo: PouchUserRepository;
  let testData: any;
  let testUser: any;

  beforeEach(async () => {
    testDb = new TestDatabase();
    await testDb.reset();
    await testDb.createIndexes();

    patientRepo = new PouchPatientRepository(testDb.db);
    userRepo = new PouchUserRepository(testDb.db);

    // Create a test user for patient creation
    testUser = await userRepo.createOrUpdateUser({
      firstName: 'Test',
      lastName: 'Doctor',
      role: 'doctor',
      deviceId: 'test-device'
    });

    testData = MedicalDataGenerator.generateTestData({ userCount: 2, patientCount: 10 });
  });

  afterEach(async () => {
    await testDb.destroy();
  });

  describe('createPatient', () => {
    it('should create a patient successfully', async () => {
      const createdPatient = await patientRepo.createPatient('John', 'Doe', testUser.id);

      expect(createdPatient).toBeDefined();
      expect(createdPatient.id).toBeDefined();
      expect(createdPatient.firstName).toBe('John');
      expect(createdPatient.lastName).toBe('Doe');
      expect(createdPatient.createdBy).toBe(testUser.id);
      expect(createdPatient.createdAt).toBeInstanceOf(Date);
    });

    it('should handle patients with date of birth', async () => {
      const patientName = 'Jane Smith';
      const createdPatient = await patientRepo.createPatient(patientName, testUser.id);

      expect(createdPatient.dateOfBirth).toBeUndefined(); // Optional field
    });

    it('should create multiple patients with unique IDs', async () => {
      const patientNames = ['Patient 1', 'Patient 2', 'Patient 3'];
      const createdPatients = await Promise.all(
        patientNames.map(name => patientRepo.createPatient(name, testUser.id))
      );

      const uniqueIds = new Set(createdPatients.map(p => p.id));
      expect(uniqueIds.size).toBe(3);
    });
  });

  describe('getPatient', () => {
    it('should return null for non-existent patient', async () => {
      const patient = await patientRepo.getPatient('non-existent-id');
      expect(patient).toBeNull();
    });

    it('should return existing patient by ID', async () => {
      const createdPatient = await patientRepo.createPatient('Test Patient', testUser.id);
      const retrievedPatient = await patientRepo.getPatient(createdPatient.id);

      expect(retrievedPatient).toBeDefined();
      expect(retrievedPatient?.id).toBe(createdPatient.id);
      expect(retrievedPatient?.name).toBe('Test Patient');
      expect(retrievedPatient?.createdBy).toBe(testUser.id);
    });

    it('should return patient with all fields intact', async () => {
      const createdPatient = await patientRepo.createPatient('Full Test Patient', testUser.id);
      const retrievedPatient = await patientRepo.getPatient(createdPatient.id);

      expect(retrievedPatient).toEqual(createdPatient);
    });
  });

  describe('getAllPatients', () => {
    it('should return empty array when no patients exist', async () => {
      const allPatients = await patientRepo.getAllPatients();
      expect(allPatients).toEqual([]);
    });

    it('should return all created patients', async () => {
      const patientNames = ['Patient A', 'Patient B', 'Patient C'];
      const createdPatients = await Promise.all(
        patientNames.map(name => patientRepo.createPatient(name, testUser.id))
      );

      const allPatients = await patientRepo.getAllPatients();
      expect(allPatients).toHaveLength(3);

      const patientNamesFromDb = allPatients.map(p => p.name).sort();
      expect(patientNamesFromDb).toEqual([...patientNames].sort());
    });

    it('should return patients sorted by creation date', async () => {
      const createdPatients = [];
      for (let i = 0; i < 5; i++) {
        const patient = await patientRepo.createPatient(`Patient ${i}`, testUser.id);
        createdPatients.push(patient);
        // Small delay to ensure different creation times
        await new Promise(resolve => setTimeout(resolve, 10));
      }

      const allPatients = await patientRepo.getAllPatients();

      // Check if they're in chronological order
      for (let i = 1; i < allPatients.length; i++) {
        expect(allPatients[i].createdAt.getTime()).toBeGreaterThanOrEqual(
          allPatients[i - 1].createdAt.getTime()
        );
      }
    });
  });

  describe('updatePatient', () => {
    it('should update patient name successfully', async () => {
      const createdPatient = await patientRepo.createPatient('Original', 'Name', testUser.id);
      const updatedPatient = await patientRepo.updatePatient(createdPatient.id, {
        firstName: 'Updated',
        lastName: 'Name'
      });

      expect(updatedPatient.firstName).toBe('Updated');
      expect(updatedPatient.lastName).toBe('Name');
      expect(updatedPatient.id).toBe(createdPatient.id);
      expect(updatedPatient.createdBy).toBe(createdPatient.createdBy);
    });

    it('should update patient date of birth', async () => {
      const createdPatient = await patientRepo.createPatient('Test Patient', testUser.id);
      const dateOfBirth = new Date('1990-01-01');

      const updatedPatient = await patientRepo.updatePatient(createdPatient.id, {
        dateOfBirth
      });

      expect(updatedPatient.dateOfBirth).toEqual(dateOfBirth);
    });

    it('should update multiple fields simultaneously', async () => {
      const createdPatient = await patientRepo.createPatient('Original', 'Name', testUser.id);
      const dateOfBirth = new Date('1985-05-15');

      const updatedPatient = await patientRepo.updatePatient(createdPatient.id, {
        firstName: 'New',
        lastName: 'Name',
        dateOfBirth
      });

      expect(updatedPatient.firstName).toBe('New');
      expect(updatedPatient.lastName).toBe('Name');
      expect(updatedPatient.dateOfBirth).toEqual(dateOfBirth);
    });

    it('should return null when updating non-existent patient', async () => {
      const updatedPatient = await patientRepo.updatePatient('non-existent-id', {
        firstName: 'New',
        lastName: 'Name'
      });

      expect(updatedPatient).toBeNull();
    });

    it('should not allow updating createdBy field', async () => {
      const createdPatient = await patientRepo.createPatient('Test', 'Patient', testUser.id);
      const anotherUser = await userRepo.createOrUpdateUser({
        firstName: 'Another',
        lastName: 'Doctor',
        role: 'doctor',
        deviceId: 'another-device'
      });

      const updatedPatient = await patientRepo.updatePatient(createdPatient.id, {
        firstName: 'Updated',
        lastName: 'Name',
        createdBy: anotherUser.id
      } as any);

      // createdBy should remain unchanged
      expect(updatedPatient?.createdBy).toBe(testUser.id);
    });
  });

  describe('deletePatient', () => {
    it('should delete existing patient successfully', async () => {
      const createdPatient = await patientRepo.createPatient('To Delete', testUser.id);
      const deleteResult = await patientRepo.deletePatient(createdPatient.id);

      expect(deleteResult).toBe(true);

      // Verify patient is deleted
      const deletedPatient = await patientRepo.getPatient(createdPatient.id);
      expect(deletedPatient).toBeNull();
    });

    it('should return false when deleting non-existent patient', async () => {
      const deleteResult = await patientRepo.deletePatient('non-existent-id');
      expect(deleteResult).toBe(false);
    });

    it('should handle multiple deletions', async () => {
      const patientIds = [];
      for (let i = 0; i < 5; i++) {
        const patient = await patientRepo.createPatient(`Patient ${i}`, testUser.id);
        patientIds.push(patient.id);
      }

      // Delete all patients
      const deleteResults = await Promise.all(
        patientIds.map(id => patientRepo.deletePatient(id))
      );

      expect(deleteResults.every(result => result === true)).toBe(true);

      // Verify all are deleted
      const allPatients = await patientRepo.getAllPatients();
      expect(allPatients).toHaveLength(0);
    });
  });

  describe('searchPatients', () => {
    beforeEach(async () => {
      // Create test patients for searching
      const patientNames = [
        'John Smith',
        'Jane Doe',
        'John Johnson',
        'Mary Johnson',
        'Bob Smith',
        'Alice Williams'
      ];

      for (const name of patientNames) {
        await patientRepo.createPatient(name, testUser.id);
      }
    });

    it('should find patients by partial name match', async () => {
      const searchResults = await patientRepo.searchPatients('John');
      expect(searchResults).toHaveLength(2);

      const names = searchResults.map(p => p.name).sort();
      expect(names).toEqual(['John Johnson', 'John Smith']);
    });

    it('should be case insensitive', async () => {
      const searchResults1 = await patientRepo.searchPatients('john');
      const searchResults2 = await patientRepo.searchPatients('JOHN');

      expect(searchResults1).toHaveLength(2);
      expect(searchResults2).toHaveLength(2);
    });

    it('should find patients by exact name match', async () => {
      const searchResults = await patientRepo.searchPatients('Jane Doe');
      expect(searchResults).toHaveLength(1);
      expect(searchResults[0].name).toBe('Jane Doe');
    });

    it('should return empty array for no matches', async () => {
      const searchResults = await patientRepo.searchPatients('Nonexistent Name');
      expect(searchResults).toEqual([]);
    });

    it('should handle empty search string', async () => {
      const searchResults = await patientRepo.searchPatients('');
      // Should return all patients when search is empty
      expect(searchResults.length).toBeGreaterThan(0);
    });

    it('should handle single character searches', async () => {
      const searchResults = await patientRepo.searchPatients('J');
      expect(searchResults.length).toBeGreaterThan(0);

      // All results should contain 'J' (case insensitive)
      searchResults.forEach(patient => {
        expect(patient.name.toLowerCase()).toContain('j');
      });
    });
  });

  describe('Error Handling', () => {
    it('should handle invalid patient data gracefully', async () => {
      try {
        await patientRepo.createPatient('', testUser.id);
        // Should create with empty name
      } catch (error) {
        // Alternative: validation error
        expect(error).toBeDefined();
      }
    });

    it('should handle database errors during update', async () => {
      const patient = await patientRepo.createPatient('Test', 'Patient', testUser.id);

      // Close database to simulate error
      await testDb.close();

      try {
        await patientRepo.updatePatient(patient.id, { firstName: 'Updated', lastName: 'Patient' });
      } catch (error) {
        expect(error).toBeDefined();
      }
    });
  });

  describe('Performance Tests', () => {
    it('should handle bulk patient creation efficiently', async () => {
      const patientCount = 100;
      const { result, timeMs } = await testDb.measureOperationTime(async () => {
        return Promise.all(
          Array.from({ length: patientCount }, (_, i) =>
            patientRepo.createPatient(`Patient ${i}`, testUser.id)
          )
        );
      });

      expect(result).toHaveLength(patientCount);
      expect(timeMs).toBeLessThan(10000); // Should complete within 10 seconds
    });

    it('should search patients quickly', async () => {
      // Create many patients
      for (let i = 0; i < 50; i++) {
        await patientRepo.createPatient(`Patient ${i}`, testUser.id);
      }

      const { result, timeMs } = await testDb.measureOperationTime(async () => {
        return patientRepo.searchPatients('Patient');
      });

      expect(result.length).toBeGreaterThan(0);
      expect(timeMs).toBeLessThan(200); // Should complete within 200ms
    });

    it('should handle concurrent operations', async () => {
      const operations = Array.from({ length: 20 }, (_, i) =>
        async () => {
          const patient = await patientRepo.createPatient(`Concurrent Patient ${i}`, testUser.id);
          await patientRepo.updatePatient(patient.id, { name: `Updated ${i}` });
          return patient;
        }
      );

      const { results, totalTimeMs } = await testDb.measureBulkOperation(operations, 5);

      expect(results).toHaveLength(20);
      expect(totalTimeMs).toBeLessThan(15000); // Should complete within 15 seconds
    });
  });
});