import { StorageService } from '../services/StorageService';
import { MedicalRecordDocument, MedicalRecordRepository as MedicalRecordRepositoryInterface } from '../types/pouchdb';
import { PouchPatientRepository } from './PouchPatientRepository';
import { LocalTrashService } from '../services/LocalTrashService';

export class PouchMedicalRecordRepository implements MedicalRecordRepositoryInterface {
  private storage: StorageService;

  constructor() {
    this.storage = StorageService.getInstance();
  }

  async createRecord(recordData: Omit<MedicalRecordDocument, '_id' | '_rev' | 'type' | 'createdAt' | 'updatedAt' | 'contentHash'>): Promise<MedicalRecordDocument> {
    try {
      const storage = this.storage.getPouchService();

      console.log('[DEBUG] Creating medical record with data:', JSON.stringify(recordData, null, 2));
      console.log('[DEBUG] Patient ID from recordData:', recordData.patientId);

      // Create immutable record with content hash
      const record = await storage.createImmutableRecord({
        type: 'medical_record',
        syncStatus: 'local', // New records start as local
        ...recordData,
      });

      console.log('[DEBUG] Record created successfully:', JSON.stringify(record, null, 2));
      console.log('[DEBUG] Record patientId:', record.patientId);

      // Update patient record count
      await this.updatePatientRecordCount(recordData.patientId);

      return record as MedicalRecordDocument;
    } catch (error) {
      console.error('Failed to create medical record:', error);
      throw new Error('Failed to create medical record');
    }
  }

  async getRecord(id: string): Promise<MedicalRecordDocument | null> {
    try {
      const storage = this.storage.getPouchService();
      return await storage.getDocument<MedicalRecordDocument>(id);
    } catch (error) {
      console.error('Failed to get medical record:', error);
      throw new Error('Failed to get medical record');
    }
  }

  async getRecordsByPatient(patientId: string): Promise<MedicalRecordDocument[]> {
    try {
      const storage = this.storage.getPouchService();

      console.log('[DEBUG] getRecordsByPatient called with patientId:', patientId);

      const records = await storage.findDocuments<MedicalRecordDocument>(
        {
          type: 'medical_record',
          patientId: patientId
        }
      );

      console.log('[DEBUG] Found records:', records.length);
      console.log('[DEBUG] Records:', JSON.stringify(records, null, 2));

      return records;
    } catch (error) {
      console.error('Failed to get patient medical records:', error);
      throw new Error('Failed to get patient medical records');
    }
  }

  async updateRecord(id: string, updates: Partial<Pick<MedicalRecordDocument, 'title' | 'content' | 'syncStatus'>>): Promise<MedicalRecordDocument> {
    try {
      const storage = this.storage.getPouchService();
      const existingRecord = await storage.getDocument<MedicalRecordDocument>(id);

      if (!existingRecord) {
        throw new Error('Medical record not found');
      }

      // Create new version with updated content instead of modifying existing one
      const newRecordData = {
        ...existingRecord,
        ...updates,
        updatedAt: new Date(),
      };

      // Create immutable record with parent hash reference
      const newRecord = await storage.createImmutableRecord(
        newRecordData,
        existingRecord.contentHash
      );

      return newRecord as MedicalRecordDocument;
    } catch (error) {
      console.error('Failed to update medical record:', error);
      throw new Error('Failed to update medical record');
    }
  }

  async markAsSynced(id: string): Promise<MedicalRecordDocument> {
    return this.updateRecord(id, { syncStatus: 'synced' });
  }

  async markAsLocal(id: string): Promise<MedicalRecordDocument> {
    return this.updateRecord(id, { syncStatus: 'local' });
  }

  async deleteRecord(id: string): Promise<boolean> {
    try {
      const storage = this.storage.getPouchService();
      const record = await storage.getDocument<MedicalRecordDocument>(id);
      
      if (!record) {
        return false;
      }

      if (record.syncStatus === 'synced') {
        throw new Error('Cannot delete a synced medical record');
      }

      LocalTrashService.getInstance().addMedicalRecord(record);
      const deleted = await storage.deleteDocument(id);
      if (deleted) {
        await this.updatePatientRecordCount(record.patientId);
      }
      return deleted;
    } catch (error) {
      console.error('Failed to delete medical record:', error);
      if (error instanceof Error && error.message.includes('synced')) {
        throw error;
      }
      throw new Error('Failed to delete medical record');
    }
  }

  async restoreRecord(id: string): Promise<MedicalRecordDocument | null> {
    try {
      const storage = this.storage.getPouchService();
      const trash = LocalTrashService.getInstance();
      const record = trash.restoreMedicalRecord(id);

      if (!record) {
        return null;
      }

      const {
        _id,
        _rev,
        contentHash,
        parentHash,
        createdAt,
        updatedAt,
        ...baseDocument
      } = record;

      const restored = await storage.createImmutableRecord(
        baseDocument as Omit<MedicalRecordDocument, '_id' | '_rev' | 'createdAt' | 'updatedAt' | 'contentHash'>,
        parentHash
      );
      await this.updatePatientRecordCount(record.patientId);
      return restored as MedicalRecordDocument;
    } catch (error) {
      console.error('Failed to restore medical record:', error);
      throw new Error('Failed to restore medical record');
    }
  }

  async getUnsyncedRecords(): Promise<MedicalRecordDocument[]> {
    try {
      const storage = this.storage.getPouchService();
      
      return await storage.findDocuments<MedicalRecordDocument>(
        { 
          type: 'medical_record',
          syncStatus: 'local' 
        }
      );
    } catch (error) {
      console.error('Failed to get unsynced medical records:', error);
      throw new Error('Failed to get unsynced medical records');
    }
  }

  async checkContentHashExists(hash: string): Promise<boolean> {
    try {
      const storage = this.storage.getPouchService();
      const existingRecord = await storage.getDocument<MedicalRecordDocument>(`medical_record_${hash}`);
      return existingRecord !== null;
    } catch (error) {
      return false;
    }
  }

  async getRecordsByAuthor(authorId: string): Promise<MedicalRecordDocument[]> {
    try {
      const storage = this.storage.getPouchService();
      
      return await storage.findDocuments<MedicalRecordDocument>(
        { 
          type: 'medical_record',
          'author.id': authorId 
        },
        { sort: [{ createdAt: 'desc' }] }
      );
    } catch (error) {
      console.error('Failed to get medical records by author:', error);
      throw new Error('Failed to get medical records by author');
    }
  }

  async getRecordsByType(recordType: string): Promise<MedicalRecordDocument[]> {
    try {
      const storage = this.storage.getPouchService();
      
      return await storage.findDocuments<MedicalRecordDocument>(
        { 
          type: 'medical_record',
          'content.type': recordType 
        },
        { sort: [{ createdAt: 'desc' }] }
      );
    } catch (error) {
      console.error('Failed to get medical records by type:', error);
      throw new Error('Failed to get medical records by type');
    }
  }

  async searchRecords(query: string): Promise<MedicalRecordDocument[]> {
    try {
      const storage = this.storage.getPouchService();
      
      // Search by title, description, patient name, or author name
      const searchRegex = new RegExp(query, 'i');
      
      const records = await storage.findDocuments<MedicalRecordDocument>(
        { type: 'medical_record' }
      );

      return records.filter(record => 
        searchRegex.test(record.content.title) ||
        searchRegex.test(record.content.description) ||
        searchRegex.test(record.patientName) ||
        searchRegex.test(record.author.name)
      );
    } catch (error) {
      console.error('Failed to search medical records:', error);
      throw new Error('Failed to search medical records');
    }
  }

  private async updatePatientRecordCount(patientId: string): Promise<void> {
    try {
      const storage = this.storage.getPouchService();
      const patientRepository = new PouchPatientRepository();
      
      const recordCount = await this.getRecordsByPatient(patientId);
      await patientRepository.updatePatient(patientId, { recordCount: recordCount.length });
    } catch (error) {
      console.warn('Failed to update patient record count:', error);
      // Don't throw error as this is not critical
    }
  }
}
