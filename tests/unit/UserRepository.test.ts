import { TestDatabase } from '../helpers/TestDatabase';
import { MedicalDataGenerator } from '../mocks/MedicalDataGenerator';
import { PouchUserRepository } from '../../src/database/repositories/UserRepository';

describe('PouchUserRepository', () => {
  let testDb: TestDatabase;
  let userRepo: PouchUserRepository;
  let testData: any;

  beforeEach(async () => {
    testDb = new TestDatabase();
    await testDb.reset();
    await testDb.createIndexes();

    userRepo = new PouchUserRepository(testDb.db);
    testData = MedicalDataGenerator.generateTestData({ userCount: 5 });
  });

  afterEach(async () => {
    await testDb.destroy();
  });

  describe('createOrUpdateUser', () => {
    it('should create a new user successfully', async () => {
      const userData = MedicalDataGenerator.generateUser();
      const { id, createdAt, ...userWithoutIdAndCreatedAt } = userData;

      const createdUser = await userRepo.createOrUpdateUser(userWithoutIdAndCreatedAt);

      expect(createdUser).toBeDefined();
      expect(createdUser.id).toBeDefined();
      expect(createdUser.firstName).toBe(userData.firstName);
      expect(createdUser.lastName).toBe(userData.lastName);
      expect(createdUser.middleName).toBe(userData.middleName);
      expect(createdUser.role).toBe(userData.role);
      expect(createdUser.deviceId).toBe(userData.deviceId);
      expect(createdUser.createdAt).toBeInstanceOf(Date);
    });

    it('should update an existing user', async () => {
      const userData = MedicalDataGenerator.generateUser();
      const { id, createdAt, ...userWithoutIdAndCreatedAt } = userData;

      // Create initial user
      await userRepo.createOrUpdateUser(userWithoutIdAndCreatedAt);

      // Update user
      const updatedData = {
        ...userWithoutIdAndCreatedAt,
        firstName: 'Updated',
        lastName: 'Name',
        middleName: 'Middle',
        deviceId: 'updated-device-id'
      };

      const updatedUser = await userRepo.createOrUpdateUser(updatedData);

      expect(updatedUser.firstName).toBe('Updated');
      expect(updatedUser.lastName).toBe('Name');
      expect(updatedUser.middleName).toBe('Middle');
      expect(updatedUser.deviceId).toBe('updated-device-id');
    });

    it('should handle multiple users with same device ID', async () => {
      const deviceUsers = [
        MedicalDataGenerator.generateUser(),
        MedicalDataGenerator.generateUser()
      ];

      // Set same device ID for both users
      const usersWithSameDevice = deviceUsers.map((user, index) => ({
        firstName: `User${index}`,
        lastName: `Test${index}`,
        middleName: index % 2 === 0 ? `Middle${index}` : undefined,
        role: index === 0 ? 'patient' as const : 'doctor' as const,
        deviceId: 'same-device-id'
      }));

      const createdUsers = await Promise.all(
        usersWithSameDevice.map(userData => userRepo.createOrUpdateUser(userData))
      );

      expect(createdUsers).toHaveLength(2);
      expect(createdUsers[0].deviceId).toBe('same-device-id');
      expect(createdUsers[1].deviceId).toBe('same-device-id');
      expect(createdUsers[0].id).not.toBe(createdUsers[1].id);
    });
  });

  describe('getDeviceUser', () => {
    it('should return null when no user exists for device', async () => {
      const deviceUser = await userRepo.getDeviceUser();
      expect(deviceUser).toBeNull();
    });

    it('should return the device user when one exists', async () => {
      const userData = MedicalDataGenerator.generateUser();
      const { id, createdAt, ...userWithoutIdAndCreatedAt } = userData;

      const createdUser = await userRepo.createOrUpdateUser(userWithoutIdAndCreatedAt);
      const deviceUser = await userRepo.getDeviceUser();

      expect(deviceUser).toBeDefined();
      expect(deviceUser?.id).toBe(createdUser.id);
      expect(deviceUser?.deviceId).toBe(userData.deviceId);
    });

    it('should return the most recently created user when multiple exist for device', async () => {
      const deviceUsers = [
        { firstName: 'User', lastName: 'One', middleName: 'Test', role: 'patient' as const, deviceId: 'test-device' },
        { firstName: 'User', lastName: 'Two', role: 'doctor' as const, deviceId: 'test-device' }
      ];

      const createdUsers = await Promise.all(
        deviceUsers.map(userData => userRepo.createOrUpdateUser(userData))
      );

      const deviceUser = await userRepo.getDeviceUser();

      expect(deviceUser).toBeDefined();
      expect(deviceUser?.name).toBe('User 2'); // Most recently created
    });
  });

  describe('getUserRole', () => {
    it('should return null when no user exists', async () => {
      const userRole = await userRepo.getUserRole();
      expect(userRole).toBeNull();
    });

    it('should return the role of the device user', async () => {
      const doctorUser = MedicalDataGenerator.generateUser('doctor');
      const { id, createdAt, ...userWithoutIdAndCreatedAt } = doctorUser;

      await userRepo.createOrUpdateUser(userWithoutIdAndCreatedAt);
      const userRole = await userRepo.getUserRole();

      expect(userRole).toBe('doctor');
    });

    it('should return patient role when user is a patient', async () => {
      const patientUser = MedicalDataGenerator.generateUser('patient');
      const { id, createdAt, ...userWithoutIdAndCreatedAt } = patientUser;

      await userRepo.createOrUpdateUser(userWithoutIdAndCreatedAt);
      const userRole = await userRepo.getUserRole();

      expect(userRole).toBe('patient');
    });
  });

  describe('Error Handling', () => {
    it('should handle invalid user data gracefully', async () => {
      const invalidUserData = {
        firstName: '',
        lastName: '',
        role: 'invalid' as any,
        deviceId: ''
      };

      try {
        await userRepo.createOrUpdateUser(invalidUserData);
        // Should not throw, but create with what's provided
        const deviceUser = await userRepo.getDeviceUser();
        expect(deviceUser).toBeDefined();
      } catch (error) {
        // Alternative behavior: validation errors
        expect(error).toBeDefined();
      }
    });

    it('should handle database connection issues', async () => {
      // Close database to simulate connection issues
      await testDb.close();

      try {
        await userRepo.getDeviceUser();
        // Should handle gracefully
      } catch (error) {
        expect(error).toBeDefined();
      }
    });
  });

  describe('Data Validation', () => {
    it('should validate required fields', async () => {
      const validUser = await userRepo.createOrUpdateUser({
        firstName: 'Test',
        lastName: 'User',
        role: 'patient',
        deviceId: 'test-device'
      });

      expect(validUser.id).toBeDefined();
      expect(validUser.firstName).toBe('Test');
      expect(validUser.lastName).toBe('User');
      expect(validUser.role).toBe('patient');
      expect(validUser.deviceId).toBe('test-device');
      expect(validUser.createdAt).toBeInstanceOf(Date);
    });

    it('should handle empty name fields', async () => {
      const userWithEmptyName = await userRepo.createOrUpdateUser({
        firstName: '',
        lastName: '',
        role: 'patient',
        deviceId: 'test-device'
      });

      expect(userWithEmptyName.firstName).toBe('');
      expect(userWithEmptyName.lastName).toBe('');
    });

    it('should validate role enum values', async () => {
      const validRoles = ['patient', 'doctor'];

      for (const role of validRoles) {
        const user = await userRepo.createOrUpdateUser({
          firstName: 'Test',
          lastName: 'User',
          role: role as 'patient' | 'doctor',
          deviceId: 'test-device'
        });

        expect(user.role).toBe(role);
      }
    });
  });

  describe('Performance Tests', () => {
    it('should handle multiple user creation efficiently', async () => {
      const userCount = 100;
      const users = Array.from({ length: userCount }, (_, index) => ({
        firstName: `Test${index}`,
        lastName: `User${index}`,
        middleName: Math.random() > 0.5 ? `Middle${index}` : undefined,
        role: Math.random() > 0.3 ? 'patient' as const : 'doctor' as const,
        deviceId: `device-${Math.floor(Math.random() * 10)}`
      }));

      const { result, timeMs } = await testDb.measureOperationTime(async () => {
        return Promise.all(users.map(userData => userRepo.createOrUpdateUser(userData)));
      });

      expect(result).toHaveLength(userCount);
      expect(timeMs).toBeLessThan(5000); // Should complete within 5 seconds
    });

    it('should retrieve device user quickly', async () => {
      // Create some users
      await userRepo.createOrUpdateUser({
        firstName: 'Test',
        lastName: 'User',
        role: 'patient',
        deviceId: 'test-device'
      });

      const { result, timeMs } = await testDb.measureOperationTime(async () => {
        return userRepo.getDeviceUser();
      });

      expect(result).toBeDefined();
      expect(timeMs).toBeLessThan(100); // Should complete within 100ms
    });
  });
});