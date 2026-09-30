import PouchDB from 'pouchdb-browser';
import { User, Patient, MedicalRecord, SyncOperation, SyncMetadata } from '../../src/database/types';

export class TestDatabase {
  private db: PouchDB.Database<any>;
  private dbName: string;

  constructor(dbName: string = 'medmesh_test_db') {
    this.dbName = dbName;
    this.db = new PouchDB(dbName);
  }

  async reset(): Promise<void> {
    try {
      await this.db.destroy();
      this.db = new PouchDB(this.dbName);
    } catch (error) {
      console.warn('Database reset failed:', error);
      // Create new DB if destroy fails
      this.db = new PouchDB(`${this.dbName}_${Date.now()}`);
    }
  }

  async close(): Promise<void> {
    try {
      await this.db.close();
    } catch (error) {
      console.warn('Database close failed:', error);
    }
  }

  async destroy(): Promise<void> {
    try {
      await this.db.destroy();
    } catch (error) {
      console.warn('Database destroy failed:', error);
    }
  }

  // Helper methods for bulk operations
  async createUsers(users: User[]): Promise<User[]> {
    const docs = users.map(user => ({
      _id: `user:${user.id}`,
      type: 'user',
      data: user
    }));

    const results = await this.db.bulkDocs(docs);
    return this.mapResultsToEntities(results, users);
  }

  async createPatients(patients: Patient[]): Promise<Patient[]> {
    const docs = patients.map(patient => ({
      _id: `patient:${patient.id}`,
      type: 'patient',
      data: patient
    }));

    const results = await this.db.bulkDocs(docs);
    return this.mapResultsToEntities(results, patients);
  }

  async createMedicalRecords(records: MedicalRecord[]): Promise<MedicalRecord[]> {
    const docs = records.map(record => ({
      _id: `medical_record:${record.id}`,
      type: 'medical_record',
      data: record
    }));

    const results = await this.db.bulkDocs(docs);
    return this.mapResultsToEntities(results, records);
  }

  async createSyncOperations(operations: SyncOperation[]): Promise<SyncOperation[]> {
    const docs = operations.map(operation => ({
      _id: `sync_operation:${operation.id}`,
      type: 'sync_operation',
      data: operation
    }));

    const results = await this.db.bulkDocs(docs);
    return this.mapResultsToEntities(results, operations);
  }

  async getAllDocuments(): Promise<any[]> {
    const result = await this.db.allDocs({
      include_docs: true
    });

    return result.rows
      .filter(row => !row.id.startsWith('_'))
      .map(row => row.doc);
  }

  async getDocumentByType(type: string): Promise<any[]> {
    const result = await this.db.find({
      selector: {
        type: type
      }
    });

    return result.docs.map(doc => doc.data);
  }

  async countDocuments(): Promise<number> {
    const result = await this.db.allDocs();
    return result.rows.filter(row => !row.id.startsWith('_')).length;
  }

  async countByType(type: string): Promise<number> {
    const docs = await this.getDocumentByType(type);
    return docs.length;
  }

  async getDatabaseInfo(): Promise<any> {
    return await this.db.info();
  }

  async createIndexes(): Promise<void> {
    try {
      // Create indexes for common queries
      await this.db.createIndex({
        index: {
          fields: ['type']
        }
      });

      await this.db.createIndex({
        index: {
          fields: ['data.patientId']
        }
      });

      await this.db.createIndex({
        index: {
          fields: ['data.authorId']
        }
      });

      await this.db.createIndex({
        index: {
          fields: ['data.recordType']
        }
      });

      await this.db.createIndex({
        index: {
          fields: ['data.isSynced']
        }
      });
    } catch (error) {
      console.warn('Index creation failed:', error);
    }
  }

  // Utility methods for test assertions
  async assertUserCount(expectedCount: number): Promise<boolean> {
    const actualCount = await this.countByType('user');
    return actualCount === expectedCount;
  }

  async assertPatientCount(expectedCount: number): Promise<boolean> {
    const actualCount = await this.countByType('patient');
    return actualCount === expectedCount;
  }

  async assertMedicalRecordCount(expectedCount: number): Promise<boolean> {
    const actualCount = await this.countByType('medical_record');
    return actualCount === expectedCount;
  }

  async assertSyncOperationCount(expectedCount: number): Promise<boolean> {
    const actualCount = await this.countByType('sync_operation');
    return actualCount === expectedCount;
  }

  async findUserById(id: string): Promise<User | null> {
    try {
      const doc = await this.db.get(`user:${id}`);
      return doc.data;
    } catch (error) {
      return null;
    }
  }

  async findPatientById(id: string): Promise<Patient | null> {
    try {
      const doc = await this.db.get(`patient:${id}`);
      return doc.data;
    } catch (error) {
      return null;
    }
  }

  async findMedicalRecordById(id: string): Promise<MedicalRecord | null> {
    try {
      const doc = await this.db.get(`medical_record:${id}`);
      return doc.data;
    } catch (error) {
      return null;
    }
  }

  async findRecordsByPatientId(patientId: string): Promise<MedicalRecord[]> {
    const result = await this.db.find({
      selector: {
        type: 'medical_record',
        'data.patientId': patientId
      }
    });

    return result.docs.map(doc => doc.data);
  }

  async findUnsyncedRecords(): Promise<MedicalRecord[]> {
    const result = await this.db.find({
      selector: {
        type: 'medical_record',
        'data.isSynced': false
      }
    });

    return result.docs.map(doc => doc.data);
  }

  // Performance measurement helpers
  async measureOperationTime<T>(operation: () => Promise<T>): Promise<{ result: T; timeMs: number }> {
    const startTime = Date.now();
    const result = await operation();
    const endTime = Date.now();
    return { result, timeMs: endTime - startTime };
  }

  async measureBulkOperation<T>(
    operations: (() => Promise<T>)[],
    concurrency: number = 1
  ): Promise<{ results: T[]; totalTimeMs: number; averageTimeMs: number }> {
    const startTime = Date.now();

    const results: T[] = [];
    for (let i = 0; i < operations.length; i += concurrency) {
      const batch = operations.slice(i, i + concurrency);
      const batchResults = await Promise.all(batch.map(op => op()));
      results.push(...batchResults);
    }

    const endTime = Date.now();
    const totalTimeMs = endTime - startTime;
    const averageTimeMs = totalTimeMs / operations.length;

    return { results, totalTimeMs, averageTimeMs };
  }

  private mapResultsToEntities(results: any[], originalEntities: any[]): any[] {
    return results
      .filter(result => result.ok)
      .map((result, index) => originalEntities[index])
      .filter(entity => entity !== undefined);
  }

  // Database validation methods
  async validateDataIntegrity(): Promise<{
    isValid: boolean;
    issues: string[];
    statistics: any;
  }> {
    const issues: string[] = [];
    const statistics = {
      totalDocuments: 0,
      documentsByType: {} as Record<string, number>,
      orphanedRecords: 0,
      missingReferences: 0
    };

    try {
      // Get all documents
      const allDocs = await this.getAllDocuments();
      statistics.totalDocuments = allDocs.length;

      // Count by type
      allDocs.forEach(doc => {
        statistics.documentsByType[doc.type] = (statistics.documentsByType[doc.type] || 0) + 1;
      });

      // Check for orphaned medical records (records without valid patients)
      const medicalRecords = await this.getDocumentByType('medical_record');
      const patients = await this.getDocumentByType('patient');
      const patientIds = new Set(patients.map((p: Patient) => p.id));

      for (const record of medicalRecords) {
        if (!patientIds.has(record.patientId)) {
          issues.push(`Orphaned medical record ${record.id} references non-existent patient ${record.patientId}`);
          statistics.orphanedRecords++;
        }
      }

      // Check for missing references in sync operations
      const syncOperations = await this.getDocumentByType('sync_operation');
      for (const operation of syncOperations) {
        if (!patientIds.has(operation.fromPatientId)) {
          issues.push(`Sync operation ${operation.id} references non-existent patient ${operation.fromPatientId}`);
          statistics.missingReferences++;
        }

        if (operation.toPatientId && !patientIds.has(operation.toPatientId)) {
          issues.push(`Sync operation ${operation.id} references non-existent target patient ${operation.toPatientId}`);
          statistics.missingReferences++;
        }
      }

      return {
        isValid: issues.length === 0,
        issues,
        statistics
      };
    } catch (error) {
      issues.push(`Data integrity validation failed: ${error}`);
      return {
        isValid: false,
        issues,
        statistics
      };
    }
  }
}