// Simple test script to verify database functionality
import { DatabaseService } from './src/database/services/PouchDatabaseService.js';
import { PouchUserRepository } from './src/database/repositories/PouchPatientRepository.js';
import { PouchPatientRepository } from './src/database/repositories/PouchPatientRepository.js';
import { PouchMedicalRecordRepository } from './src/database/repositories/PouchMedicalRecordRepository.js';

async function testDatabase() {
  console.log('🧪 Starting database tests...');
  
  try {
    // Initialize database
    console.log('1. Initializing database...');
    const dbService = DatabaseService.getInstance();
    await dbService.initialize();
    console.log('✅ Database initialized successfully');

    // Test user creation
    console.log('2. Testing user creation...');
    const userRepo = new PouchUserRepository();
    const testUser = await userRepo.createOrUpdateUser({
      firstName: 'Test',
      lastName: 'Doctor',
      role: 'doctor',
      deviceId: 'test-device-123',
    });
    console.log('✅ User created:', testUser.firstName, testUser.lastName, testUser.id);

    // Test patient creation
    console.log('3. Testing patient creation...');
    const patientRepo = new PouchPatientRepository();
    const testPatient = await patientRepo.createPatient({
      firstName: 'Test',
      lastName: 'Patient',
      createdBy: testUser.id,
    });
    console.log('✅ Patient created:', testPatient.firstName, testPatient.lastName, testPatient._id);

    // Test medical record creation
    console.log('4. Testing medical record creation...');
    const medicalRecordRepo = new PouchMedicalRecordRepository();
    const testRecord = await medicalRecordRepo.createRecord({
      patientId: testPatient._id,
      patientName: `${testPatient.firstName} ${testPatient.lastName}`,
      content: {
        title: 'Test Diagnosis',
        description: 'Test medical record content',
        type: 'diagnosis',
      },
      author: {
        id: testUser.id,
        name: `${testUser.firstName} ${testUser.lastName}`,
      },
      authorType: 'doctor',
      sourceDeviceId: 'test-device-123',
      isSynced: false,
    });
    console.log('✅ Medical record created:', testRecord._id);

    // Test retrieving data
    console.log('5. Testing data retrieval...');
    const retrievedPatient = await patientRepo.getPatient(testPatient._id);
    const retrievedRecords = await medicalRecordRepo.getRecordsByPatient(testPatient._id);
    console.log('✅ Retrieved patient:', retrievedPatient?.firstName, retrievedPatient?.lastName);
    console.log('✅ Retrieved records count:', retrievedRecords.length);

    // Test search functionality
    console.log('6. Testing search functionality...');
    const searchResults = await patientRepo.searchPatients('Test');
    console.log('✅ Search results count:', searchResults.length);

    // Test record search
    console.log('7. Testing record search functionality...');
    const recordSearchResults = await medicalRecordRepo.searchRecords('Diagnosis');
    console.log('✅ Record search results count:', recordSearchResults.length);

    // Test get records by author
    console.log('8. Testing get records by author...');
    const authorRecords = await medicalRecordRepo.getRecordsByAuthor(testUser.id);
    console.log('✅ Records by author count:', authorRecords.length);

    // Test get records by type
    console.log('9. Testing get records by type...');
    const typeRecords = await medicalRecordRepo.getRecordsByType('diagnosis');
    console.log('✅ Records by type count:', typeRecords.length);

    console.log('\n🎉 All database tests completed successfully!');

  } catch (error) {
    console.error('\n❌ Test failed:', error);
    throw error;
  }
}

// Auto-run if this file is executed directly
const isMainModule = import.meta.url === `file://${process.argv[1]}`;
if (isMainModule) {
  testDatabase().catch(error => {
    console.error(error);
    process.exit(1);
  });
}

export { testDatabase };
