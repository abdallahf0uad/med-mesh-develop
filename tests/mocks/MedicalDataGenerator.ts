import { faker } from '@faker-js/faker';
import { v4 as uuidv4 } from 'uuid';
import { User, Patient, MedicalRecord, SyncOperation } from '../../src/database/types';

// Medical data constants for realistic mock data
const MEDICAL_CONDITIONS = [
  'Hypertension', 'Type 2 Diabetes', 'Asthma', 'Arthritis', 'Depression',
  'Anxiety', 'Migraine', 'GERD', 'Sleep Apnea', 'Osteoporosis',
  'Heart Disease', 'COPD', 'Allergies', 'Eczema', 'IBS'
];

const MEDICATIONS = [
  'Lisinopril 10mg', 'Metformin 500mg', 'Albuterol Inhaler', 'Ibuprofen 400mg',
  'Sertraline 50mg', 'Loratadine 10mg', 'Omeprazole 20mg', 'Atorvastatin 20mg',
  'Levothyroxine 50mcg', 'Amlodipine 5mg', 'Metoprolol 25mg', 'Gabapentin 300mg',
  'Prednisone 5mg', 'Vitamin D3 1000IU', 'Calcium Carbonate 500mg'
];

const MEDICAL_TESTS = [
  'Complete Blood Count (CBC)', 'Lipid Panel', 'HbA1c', 'Thyroid Panel',
  'Chest X-Ray', 'EKG', 'Mammogram', 'Colonoscopy', 'Bone Density Scan',
  'MRI Brain', 'CT Scan Abdomen', 'Ultrasound', 'Stress Test', 'Pulmonary Function Test'
];

const DOCTOR_SPECIALTIES = [
  'Internal Medicine', 'Family Medicine', 'Cardiology', 'Endocrinology',
  'Pulmonology', 'Dermatology', 'Orthopedics', 'Neurology', 'Psychiatry',
  'Pediatrics', 'Obstetrics/Gynecology', 'Gastroenterology'
];

export class MedicalDataGenerator {
  private static deviceId = faker.datatype.uuid();

  static generateUser(role?: 'patient' | 'doctor'): User {
    const userRole = role || (faker.datatype.boolean(0.3) ? 'doctor' : 'patient');
    const firstName = faker.name.firstName();
    const lastName = faker.name.lastName();
    const middleName = faker.datatype.boolean(0.2) ? faker.name.firstName() : undefined; // 20% chance of having middle name

    return {
      id: uuidv4(),
      firstName,
      middleName,
      lastName,
      role: userRole,
      deviceId: userRole === 'patient' ? faker.datatype.uuid() : this.deviceId,
      createdAt: faker.date.past(5)
    };
  }

  static generatePatient(createdBy?: string): Patient {
    const firstName = faker.name.firstName();
    const lastName = faker.name.lastName();
    const middleName = faker.datatype.boolean(0.25) ? faker.name.firstName() : undefined; // 25% chance of having middle name
    const dateOfBirth = faker.date.birthdate({ min: 18, max: 90, mode: 'age' });

    return {
      id: uuidv4(),
      firstName,
      middleName,
      lastName,
      dateOfBirth,
      createdAt: faker.date.past(3),
      createdBy: createdBy || uuidv4()
    };
  }

  static generateMedicalRecord(
    patientId: string,
    authorId: string,
    authorType: 'doctor' | 'patient',
    existingHashes?: Set<string>
  ): MedicalRecord {
    let contentHash: string;
    let content: string;

    const recordType = faker.helpers.weightedArrayElement([
      { weight: 25, value: 'diagnosis' as const },
      { weight: 30, value: 'prescription' as const },
      { weight: 25, value: 'test' as const },
      { weight: 20, value: 'note' as const }
    ]);

    switch (recordType) {
      case 'diagnosis':
        const condition = faker.helpers.arrayElement(MEDICAL_CONDITIONS);
        const severity = faker.helpers.arrayElement(['Mild', 'Moderate', 'Severe']);
        content = `Diagnosis: ${condition} - ${severity} severity. ` +
                 `Patient presents with ${faker.lorem.sentences(2)}. ` +
                 `Recommended treatment includes ${faker.lorem.sentences(1)}.`;
        break;

      case 'prescription':
        const medication = faker.helpers.arrayElement(MEDICATIONS);
        const dosage = faker.helpers.arrayElement(['once daily', 'twice daily', 'three times daily', 'as needed']);
        const duration = faker.helpers.arrayElement(['7 days', '14 days', '30 days', '90 days', 'indefinitely']);
        content = `Prescription: ${medication}\n` +
                 `Dosage: Take ${dosage}\n` +
                 `Duration: ${duration}\n` +
                 `Instructions: ${faker.lorem.sentences(2)}`;
        break;

      case 'test':
        const test = faker.helpers.arrayElement(MEDICAL_TESTS);
        const result = faker.helpers.arrayElement(['Normal', 'Abnormal', 'Borderline']);
        content = `Medical Test: ${test}\n` +
                 `Result: ${result}\n` +
                 `Date: ${faker.date.recent(30).toLocaleDateString()}\n` +
                 `Notes: ${faker.lorem.sentences(2)}`;
        break;

      case 'note':
        content = `Clinical Note: ${faker.lorem.paragraphs(2)}`;
        break;

      default:
        content = faker.lorem.paragraphs(2);
    }

    // Ensure unique content hash
    do {
      contentHash = faker.datatype.hexadecimal({ length: 32, prefix: '' });
    } while (existingHashes?.has(contentHash));

    if (existingHashes) {
      existingHashes.add(contentHash);
    }

    return {
      id: uuidv4(),
      patientId,
      contentHash,
      content,
      authorType,
      authorId,
      recordType,
      createdAt: faker.date.recent(365),
      sourceDeviceId: faker.datatype.uuid(),
      isSynced: faker.datatype.boolean(0.7) // 70% chance of being synced
    };
  }

  static generateSyncOperation(
    patientIds: string[],
    recordIds: string[],
    performedBy: string
  ): SyncOperation {
    const operationType = faker.helpers.arrayElement(['merge', 'split']);
    const fromPatientId = faker.helpers.arrayElement(patientIds);

    let toPatientId: string | undefined;
    if (operationType === 'merge') {
      // For merge, pick a different patient
      const availablePatients = patientIds.filter(id => id !== fromPatientId);
      toPatientId = availablePatients.length > 0 ? faker.helpers.arrayElement(availablePatients) : undefined;
    }

    return {
      id: uuidv4(),
      operationType,
      fromPatientId,
      toPatientId,
      recordIds: recordIds.slice(0, faker.datatype.number({ min: 1, max: Math.min(5, recordIds.length) })),
      performedBy,
      performedAt: faker.date.recent(90),
      reason: faker.lorem.sentences(1),
      isSynced: faker.datatype.boolean(0.6)
    };
  }

  static generateTestData(config: any = {}) {
    const {
      userCount = 10,
      patientCount = 50,
      recordsPerPatient = { min: 5, max: 25 },
      doctorRatio = 0.3
    } = config;

    const users: User[] = [];
    const patients: Patient[] = [];
    const medicalRecords: MedicalRecord[] = [];
    const syncOperations: SyncOperation[] = [];

    // Generate users
    const doctorCount = Math.floor(userCount * doctorRatio);
    const patientUserCount = userCount - doctorCount;

    for (let i = 0; i < doctorCount; i++) {
      users.push(this.generateUser('doctor'));
    }

    for (let i = 0; i < patientUserCount; i++) {
      users.push(this.generateUser('patient'));
    }

    const doctors = users.filter(u => u.role === 'doctor');
    const patientUsers = users.filter(u => u.role === 'patient');

    // Generate patients
    for (let i = 0; i < patientCount; i++) {
      const createdBy = faker.helpers.arrayElement(patientUsers).id;
      patients.push(this.generatePatient(createdBy));
    }

    // Generate medical records
    const contentHashes = new Set<string>();
    for (const patient of patients) {
      const recordCount = faker.datatype.number(recordsPerPatient);

      for (let i = 0; i < recordCount; i++) {
        const isDoctorAuthor = faker.datatype.boolean(0.8); // 80% chance doctor creates record
        const author = isDoctorAuthor
          ? faker.helpers.arrayElement(doctors)
          : faker.helpers.arrayElement(patientUsers.filter(u => u.id === patient.createdBy));

        const record = this.generateMedicalRecord(
          patient.id,
          author.id,
          author.role,
          contentHashes
        );
        medicalRecords.push(record);
      }
    }

    // Generate some sync operations
    const recordIds = medicalRecords.map(r => r.id);
    const patientIds = patients.map(p => p.id);

    for (let i = 0; i < Math.floor(patientCount * 0.1); i++) { // 10% of patients have sync operations
      const performedBy = faker.helpers.arrayElement(doctors).id;
      const syncOp = this.generateSyncOperation(patientIds, recordIds, performedBy);
      syncOperations.push(syncOp);
    }

    return {
      users,
      patients,
      medicalRecords,
      syncOperations,
      statistics: {
        totalUsers: users.length,
        totalPatients: patients.length,
        totalRecords: medicalRecords.length,
        totalSyncOperations: syncOperations.length,
        averageRecordsPerPatient: medicalRecords.length / patients.length,
        syncedRecords: medicalRecords.filter(r => r.isSynced).length,
        unSyncedRecords: medicalRecords.filter(r => !r.isSynced).length
      }
    };
  }

  static generatePerformanceTestData(recordCount: number) {
    const users = [
      this.generateUser('doctor'),
      this.generateUser('patient')
    ];

    const patients: Patient[] = [];
    const medicalRecords: MedicalRecord[] = [];
    const contentHashes = new Set<string>();

    // Generate patients
    const patientCount = Math.min(100, Math.floor(recordCount / 10));
    for (let i = 0; i < patientCount; i++) {
      patients.push(this.generatePatient(users[1].id));
    }

    // Generate medical records
    for (let i = 0; i < recordCount; i++) {
      const patient = faker.helpers.arrayElement(patients);
      const record = this.generateMedicalRecord(
        patient.id,
        users[0].id,
        'doctor',
        contentHashes
      );
      medicalRecords.push(record);
    }

    return {
      users,
      patients,
      medicalRecords,
      statistics: {
        totalUsers: users.length,
        totalPatients: patients.length,
        totalRecords: medicalRecords.length
      }
    };
  }
}