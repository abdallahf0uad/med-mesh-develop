// Cross-platform database service using PouchDB
import { DatabaseService as PouchDatabaseService } from './PouchDatabaseService';
import { 
  BaseDocument, 
  UserDocument, 
  PatientDocument, 
  MedicalRecordDocument,
  SyncOperationDocument,
  SyncMetadataDocument 
} from '../types/pouchdb';


export interface DatabaseError {
  code: string;
  message: string;
}

// PouchDB-based DatabaseService wrapper for backward compatibility
export class DatabaseService {
  private static instance: DatabaseService;
  private pouchService: PouchDatabaseService;
  private initialized = false;

  static getInstance(): DatabaseService {
    if (!DatabaseService.instance) {
      DatabaseService.instance = new DatabaseService();
    }
    return DatabaseService.instance;
  }

  constructor() {
    this.pouchService = PouchDatabaseService.getInstance();
  }

  async initialize(): Promise<void> {
    if (this.initialized) return;

    try {
      await this.pouchService.initialize();
      this.initialized = true;
      console.log('Database initialized successfully with PouchDB');
    } catch (error) {
      console.error('Database initialization failed:', error);
      throw error;
    }
  }

  
  // Get repository for specific entity type
  async getRepository<T>(entity: new () => T): Promise<any> {
    if (!this.initialized) {
      throw new Error('Database not initialized');
    }

    // Return repository based on entity type
    const entityName = entity.name.toLowerCase();
    
    switch (entityName) {
      case 'user':
        return this.getUserRepository();
      case 'patient':
        return this.getPatientRepository();
      case 'medicalrecord':
        return this.getMedicalRecordRepository();
      case 'syncoperation':
        return this.getSyncOperationRepository();
      case 'syncmetadata':
        return this.getSyncMetadataRepository();
      default:
        throw new Error(`Unknown entity type: ${entityName}`);
    }
  }

  private getUserRepository() {
    return {
      find: async () => {
        const users = await this.pouchService.findDocuments<UserDocument>(
          { type: 'user' }
        );
        return users;
      },
      findOne: async (id: string) => {
        return this.pouchService.getDocument<UserDocument>(id);
      },
      save: async (user: UserDocument) => {
        return this.pouchService.createDocument(user);
      },
      create: (data: any) => this.pouchService.createDocument<UserDocument>(data),
      remove: async (user: UserDocument) => {
        return this.pouchService.deleteDocument(user._id);
      },
      count: async () => {
        const users = await this.pouchService.findDocuments<UserDocument>(
          { type: 'user' }
        );
        return users.length;
      },
    };
  }

  private getPatientRepository() {
    return {
      find: async () => {
        const patients = await this.pouchService.findDocuments<PatientDocument>(
          { type: 'patient' }
        );
        return patients;
      },
      findOne: async (id: string) => {
        return this.pouchService.getDocument<PatientDocument>(id);
      },
      save: async (patient: PatientDocument) => {
        return this.pouchService.createDocument(patient);
      },
      create: (data: any) => this.pouchService.createDocument<PatientDocument>(data),
      remove: async (patient: PatientDocument) => {
        return this.pouchService.deleteDocument(patient._id);
      },
      count: async () => {
        const patients = await this.pouchService.findDocuments<PatientDocument>(
          { type: 'patient' }
        );
        return patients.length;
      },
    };
  }

  private getMedicalRecordRepository() {
    return {
      find: async () => {
        const records = await this.pouchService.findDocuments<MedicalRecordDocument>(
          { type: 'medical_record' }
        );
        return records;
      },
      findOne: async (id: string) => {
        return this.pouchService.getDocument<MedicalRecordDocument>(id);
      },
      save: async (record: MedicalRecordDocument) => {
        return this.pouchService.createImmutableRecord(record);
      },
      create: (data: any) => this.pouchService.createDocument<MedicalRecordDocument>(data),
      remove: async (record: MedicalRecordDocument) => {
        return this.pouchService.deleteDocument(record._id);
      },
      count: async () => {
        const records = await this.pouchService.findDocuments<MedicalRecordDocument>(
          { type: 'medical_record' }
        );
        return records.length;
      },
    };
  }

  private getSyncOperationRepository() {
    return {
      find: async () => {
        const operations = await this.pouchService.findDocuments<SyncOperationDocument>(
          { type: 'sync_operation' }
        );
        return operations;
      },
      findOne: async (id: string) => {
        return this.pouchService.getDocument<SyncOperationDocument>(id);
      },
      save: async (operation: SyncOperationDocument) => {
        return this.pouchService.createDocument(operation);
      },
      create: (data: any) => this.pouchService.createDocument<SyncOperationDocument>(data),
      remove: async (operation: SyncOperationDocument) => {
        return this.pouchService.deleteDocument(operation._id);
      },
      count: async () => {
        const operations = await this.pouchService.findDocuments<SyncOperationDocument>(
          { type: 'sync_operation' }
        );
        return operations.length;
      },
    };
  }

  private getSyncMetadataRepository() {
    return {
      find: async () => {
        const metadata = await this.pouchService.findDocuments<SyncMetadataDocument>(
          { type: 'sync_metadata' }
        );
        return metadata;
      },
      findOne: async (id: string) => {
        return this.pouchService.getDocument<SyncMetadataDocument>(id);
      },
      save: async (metadata: SyncMetadataDocument) => {
        return this.pouchService.createDocument(metadata);
      },
      create: (data: any) => this.pouchService.createDocument<SyncMetadataDocument>(data),
      remove: async (metadata: SyncMetadataDocument) => {
        return this.pouchService.deleteDocument(metadata._id);
      },
      count: async () => {
        const metadata = await this.pouchService.findDocuments<SyncMetadataDocument>(
          { type: 'sync_metadata' }
        );
        return metadata.length;
      },
    };
  }

  async close(): Promise<void> {
    if (this.initialized) {
      await this.pouchService.close();
      this.initialized = false;
    }
  }

  async clear(): Promise<void> {
    if (!this.initialized) {
      throw new Error('Database not initialized');
    }
    
    await this.pouchService.clear();
  }

  // Expose PouchDB service for advanced operations
  getPouchService(): PouchDatabaseService {
    return this.pouchService;
  }
}