// Document base interface with PouchDB-specific fields
export interface BaseDocument {
  _id: string;
  _rev?: string;
  type: string;
  createdAt: Date;
  updatedAt: Date;
  createdBy: string; // device ID
  contentHash?: string;
  parentHash?: string; // For immutable versioning
}

// User document (one per device)
export interface UserDocument extends BaseDocument {
  type: 'user';
  firstName: string;
  middleName?: string;
  lastName: string;
  role: 'patient' | 'doctor';
  deviceId: string;
  isActive: boolean;
  // Doctor profile fields (only present when role === 'doctor')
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

// Patient document with embedded relationships
export interface PatientDocument extends BaseDocument {
  type: 'patient';
  /** 9-digit numeric Patient ID shown in the UI (like a national ID number). */
  patientNumber?: string;
  firstName: string;
  middleName?: string;
  lastName: string;
  dateOfBirth?: Date;
  patientIdentifiers: {
    type: 'email' | 'phone' | 'medical_id' | 'other';
    value: string;
  }[];
  metadata?: {
    notes?: string;
    tags?: string[];
  };
  recordCount: number;
  lastRecordDate?: Date;
  /**
   * Normalised "first middle last" text used by the index-backed patient
   * search. Optional so documents written before PROMPT 5 still load; they are
   * backfilled once by DatabaseService.initialize().
   */
  searchName?: string;
}

/** Options accepted by every paged repository read. */
export interface PageOptions {
  /** Maximum number of documents to return. Defaults to 20. */
  limit?: number;
  /** Opaque cursor returned by the previous page (`nextCursor`). */
  cursor?: string | null;
}

/** A single page of documents plus the cursor for the next page. */
export interface PagedResult<T> {
  items: T[];
  /** Pass as `cursor` to fetch the next page, or null when exhausted. */
  nextCursor: string | null;
  hasMore: boolean;
}

// Medical Record document with immutable content
export interface MedicalRecordDocument extends BaseDocument {
  type: 'medical_record';
  patientId: string; // Reference to PatientDocument._id
  title: string; // Record title (plaintext)
  content: string; // Record body content (plaintext)
  syncStatus: 'synced' | 'local'; // Track sync status for UI
  author: {
    type: 'doctor' | 'patient';
    id: string; // UserDocument._id
    name: string; // Denormalized
  };
}

// Sync Operation document for tracking merges/splits
export interface SyncOperationDocument extends BaseDocument {
  type: 'sync_operation';
  operationType: 'merge' | 'split';
  affectedRecords: {
    recordId: string;
    patientId: string;
    action: 'moved' | 'copied';
  }[];
  sourceDeviceId: string;
  targetDeviceId?: string;
  reason?: string;
  status: 'pending' | 'completed' | 'failed';
}

// Device Sync Metadata
export interface SyncMetadataDocument extends BaseDocument {
  type: 'sync_metadata';
  syncSessionId: string;
  syncedRecords: string[]; // Array of document IDs
  targetDeviceId: string;
  syncStatus: 'pending' | 'in_progress' | 'completed' | 'failed';
  errorDetails?: string;
  syncTimestamp: Date;
}

// Query indexes for PouchDB
export interface DatabaseIndex {
  ddoc: string;
  name: string;
  index: {
    fields: string[];
  };
}

export const DATABASE_INDEXES: DatabaseIndex[] = [
  {
    ddoc: 'patients',
    name: 'patient-index',
    index: { fields: ['type', 'firstName', 'lastName', 'createdAt'] }
  },
  {
    // Unique numeric Patient ID lookup.
    ddoc: 'patients',
    name: 'patient-number-index',
    index: { fields: ['type', 'patientNumber'] }
  },
  {
    // Resolves the single patient profile created by this device's user.
    ddoc: 'patients',
    name: 'patient-owner-index',
    index: { fields: ['type', 'createdBy', 'createdAt'] }
  },
  {
    // Prefix search over the normalised full name.
    ddoc: 'patients',
    name: 'patient-search-index',
    index: { fields: ['type', 'searchName'] }
  },
  {
    ddoc: 'medical-records',
    name: 'record-patient-index',
    index: { fields: ['type', 'patientId', 'createdAt'] }
  },
  {
    ddoc: 'medical-records',
    name: 'record-author-index',
    index: { fields: ['type', 'author.id', 'createdAt'] }
  },
  {
    ddoc: 'content-hash',
    name: 'hash-index',
    index: { fields: ['type', 'contentHash'] }
  },
  {
    ddoc: 'sync',
    name: 'sync-status-index',
    index: { fields: ['type', 'status', 'createdAt'] }
  },
  {
    ddoc: 'medical-records',
    name: 'record-created-at-index',
    index: { fields: ['type', 'createdAt'] }
  },
  {
    // Status-filtered, newest-first pages for a single patient.
    ddoc: 'medical-records',
    name: 'record-patient-status-index',
    index: { fields: ['type', 'patientId', 'syncStatus', 'createdAt'] }
  }
];

// Content hash utilities.
// The single source of truth lives in `src/utils/contentHash.ts` (SHA-256 with
// canonical serialisation, fail-closed). It is re-exported here so existing
// imports keep resolving, while the codebase contains exactly one hash
// implementation.
export { generateContentHash, generateDocumentId } from '../../utils/contentHash';

// Repository interfaces adapted for PouchDB
export interface UserRepository {
  getDeviceUser(deviceId: string): Promise<UserDocument | null>;
  createOrUpdateUser(userData: Omit<UserDocument, '_id' | '_rev' | 'type' | 'createdAt' | 'updatedAt'>): Promise<UserDocument>;
  getUserRole(deviceId: string): Promise<'patient' | 'doctor' | null>;
}

export interface PatientRepository {
  createPatient(patientData: Omit<PatientDocument, '_id' | '_rev' | 'type' | 'createdAt' | 'updatedAt' | 'recordCount'>): Promise<PatientDocument>;
  getPatient(id: string): Promise<PatientDocument | null>;
  getAllPatients(): Promise<PatientDocument[]>;
  updatePatient(id: string, updates: Partial<PatientDocument>): Promise<PatientDocument>;
  deletePatient(id: string): Promise<boolean>;
  searchPatients(query: string): Promise<PatientDocument[]>;
  getPatientRecordCount(patientId: string): Promise<number>;
}

export interface MedicalRecordRepository {
  createRecord(recordData: Omit<MedicalRecordDocument, '_id' | '_rev' | 'type' | 'createdAt' | 'updatedAt' | 'contentHash'>): Promise<MedicalRecordDocument>;
  getRecord(id: string): Promise<MedicalRecordDocument | null>;
  getRecordsByPatient(patientId: string): Promise<MedicalRecordDocument[]>;
  updateRecord(id: string, updates: Partial<Pick<MedicalRecordDocument, 'title' | 'content' | 'syncStatus'>>): Promise<MedicalRecordDocument>; // Creates new version
  deleteRecord(id: string): Promise<boolean>;
  restoreRecord(id: string): Promise<MedicalRecordDocument | null>;
  getUnsyncedRecords(): Promise<MedicalRecordDocument[]>;
  checkContentHashExists(hash: string): Promise<boolean>;
  getRecordsByAuthor(authorId: string): Promise<MedicalRecordDocument[]>;
}

export interface SyncOperationRepository {
  createMergeOperation(
    fromPatientId: string,
    toPatientId: string,
    recordIds: string[],
    performedBy: string,
    reason?: string
  ): Promise<SyncOperationDocument>;
  createSplitOperation(
    patientId: string,
    recordIds: string[],
    performedBy: string,
    reason?: string
  ): Promise<SyncOperationDocument>;
  getOperation(id: string): Promise<SyncOperationDocument | null>;
  getUnsyncedOperations(): Promise<SyncOperationDocument[]>;
  markOperationSynced(id: string): Promise<boolean>;
}

export interface SyncMetadataRepository {
  createMetadata(recordIds: string[], targetDeviceId: string): Promise<SyncMetadataDocument>;
  updateSyncStatus(sessionId: string, status: string, errorDetails?: string): Promise<boolean>;
  getUnsyncedItems(): Promise<SyncMetadataDocument[]>;
  markItemSynced(sessionId: string): Promise<boolean>;
}
