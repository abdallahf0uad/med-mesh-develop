// Export PouchDB repositories only
export { PouchUserRepository } from './UserRepository';
export { PouchPatientRepository } from './PatientRepository';
export { PouchMedicalRecordRepository } from './MedicalRecordRepository';
export { PouchSyncOperationRepository } from './PouchSyncOperationRepository';
export { PouchSyncMetadataRepository } from './PouchSyncMetadataRepository';

// Export interfaces for type checking
export type {
  UserRepository,
  PatientRepository,
  MedicalRecordRepository,
  SyncOperationRepository,
  SyncMetadataRepository,
} from '../types';