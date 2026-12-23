// Database entity interfaces
export interface User {
  id: string;
  firstName: string;
  middleName?: string;
  lastName: string;
  role: 'patient' | 'doctor';
  deviceId: string;
  createdAt: Date;
  // Doctor profile fields
  dateOfBirth?: string;
  gender?: string;
  phoneNumber?: string;
  email?: string;
  address?: string;
  licenseNumber?: string;
  specialty?: string;
  yearsOfExperience?: string;
  hospitalClinic?: string;
  medicalLicense?: string;
  certifications?: string;
  bio?: string;
}

export interface Patient {
  id: string;
  patientNumber?: string;
  firstName: string;
  middleName?: string;
  lastName: string;
  dateOfBirth?: Date;
  createdAt: Date;
  createdBy: string; // user ID
}

export interface MedicalRecord {
  id: string;
  patientId: string;
  contentHash: string;
  content: string;
  authorType: 'doctor' | 'patient';
  authorId: string;
  recordType: 'diagnosis' | 'prescription' | 'test' | 'note';
  createdAt: Date;
  sourceDeviceId: string;
  isSynced: boolean;
}

export interface SyncOperation {
  id: string;
  operationType: 'merge' | 'split';
  fromPatientId: string;
  toPatientId?: string; // null for split operations
  recordIds: string[];
  performedBy: string;
  performedAt: Date;
  reason?: string;
  isSynced: boolean;
}

export interface SyncMetadata {
  id: number;
  recordId: string;
  recordType: 'medical_record' | 'sync_operation';
  lastSynced?: Date;
  syncTargetDevice?: string;
  syncStatus: 'pending' | 'synced' | 'failed';
}

// Repository interfaces
export interface UserRepository {
  getDeviceUser(): Promise<User | null>;
  createOrUpdateUser(userData: Omit<User, 'id' | 'createdAt'>): Promise<User>;
  getUserRole(): Promise<'patient' | 'doctor' | null>;
}

export interface PatientRepository {
  createPatient(firstName: string, lastName: string, createdBy: string, middleName?: string): Promise<Patient>;
  getPatient(id: string): Promise<Patient | null>;
  getAllPatients(): Promise<Patient[]>;
  updatePatient(id: string, updates: Partial<Patient>): Promise<Patient>;
  deletePatient(id: string): Promise<boolean>;
  searchPatients(query: string): Promise<Patient[]>;
}

export interface MedicalRecordRepository {
  createRecord(recordData: Omit<MedicalRecord, 'id' | 'createdAt'>): Promise<MedicalRecord>;
  getRecord(id: string): Promise<MedicalRecord | null>;
  getRecordsByPatient(patientId: string): Promise<MedicalRecord[]>;
  updateRecord(id: string, content: string): Promise<MedicalRecord>;
  deleteRecord(id: string): Promise<boolean>;
  restoreRecord(id: string): Promise<MedicalRecord | null>;
  getUnsyncedRecords(): Promise<MedicalRecord[]>;
  checkContentHashExists(hash: string): Promise<boolean>;
}

export interface SyncOperationRepository {
  createMergeOperation(
    fromPatientId: string,
    toPatientId: string,
    recordIds: string[],
    performedBy: string,
    reason?: string
  ): Promise<SyncOperation>;
  createSplitOperation(
    patientId: string,
    recordIds: string[],
    performedBy: string,
    reason?: string
  ): Promise<SyncOperation>;
  getOperation(id: string): Promise<SyncOperation | null>;
  getUnsyncedOperations(): Promise<SyncOperation[]>;
  markOperationSynced(id: string): Promise<boolean>;
}

export interface SyncMetadataRepository {
  createMetadata(recordId: string, recordType: string): Promise<SyncMetadata>;
  updateSyncStatus(recordId: string, status: string, targetDevice?: string): Promise<boolean>;
  getUnsyncedItems(): Promise<SyncMetadata[]>;
  markItemSynced(recordId: string, targetDevice: string): Promise<boolean>;
}
