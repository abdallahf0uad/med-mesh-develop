import { StorageService } from '../services/StorageService';
import { SyncOperationDocument, SyncOperationRepository as SyncOperationRepositoryInterface } from '../types/pouchdb';
import { SyncOperation, SyncOperationRepository as StandardSyncOperationRepository } from '../types';

export class PouchSyncOperationRepository implements StandardSyncOperationRepository {
  private storage: StorageService;

  constructor() {
    this.storage = StorageService.getInstance();
  }

  // Standard interface methods
  async createMergeOperation(
    fromPatientId: string,
    toPatientId: string,
    recordIds: string[],
    performedBy: string,
    reason?: string
  ): Promise<SyncOperation> {
    const syncDoc = await this.createMergeOperationPouch(fromPatientId, toPatientId, recordIds, performedBy, reason);

    // Convert SyncOperationDocument to SyncOperation interface
    return {
      id: syncDoc._id,
      operationType: syncDoc.operationType,
      fromPatientId: syncDoc.affectedRecords[0]?.patientId || fromPatientId,
      toPatientId: toPatientId,
      recordIds: syncDoc.affectedRecords.map(record => record.recordId),
      performedBy: syncDoc.sourceDeviceId,
      performedAt: syncDoc.createdAt,
      reason: syncDoc.reason,
      isSynced: syncDoc.status === 'completed',
    };
  }

  async createSplitOperation(
    patientId: string,
    recordIds: string[],
    performedBy: string,
    reason?: string
  ): Promise<SyncOperation> {
    const syncDoc = await this.createSplitOperationPouch(patientId, recordIds, performedBy, reason);

    // Convert SyncOperationDocument to SyncOperation interface
    return {
      id: syncDoc._id,
      operationType: syncDoc.operationType,
      fromPatientId: syncDoc.affectedRecords[0]?.patientId || patientId,
      toPatientId: undefined,
      recordIds: syncDoc.affectedRecords.map(record => record.recordId),
      performedBy: syncDoc.sourceDeviceId,
      performedAt: syncDoc.createdAt,
      reason: syncDoc.reason,
      isSynced: syncDoc.status === 'completed',
    };
  }

  async getOperation(id: string): Promise<SyncOperation | null> {
    const syncDoc = await this.getOperationPouch(id);
    if (!syncDoc) return null;

    return {
      id: syncDoc._id,
      operationType: syncDoc.operationType,
      fromPatientId: syncDoc.affectedRecords[0]?.patientId || '',
      toPatientId: syncDoc.operationType === 'merge' ? syncDoc.targetDeviceId : undefined,
      recordIds: syncDoc.affectedRecords.map(record => record.recordId),
      performedBy: syncDoc.sourceDeviceId,
      performedAt: syncDoc.createdAt,
      reason: syncDoc.reason,
      isSynced: syncDoc.status === 'completed',
    };
  }

  async getUnsyncedOperations(): Promise<SyncOperation[]> {
    const syncDocs = await this.getUnsyncedOperationsPouch();
    return syncDocs.map(doc => ({
      id: doc._id,
      operationType: doc.operationType,
      fromPatientId: doc.affectedRecords[0]?.patientId || '',
      toPatientId: doc.operationType === 'merge' ? doc.targetDeviceId : undefined,
      recordIds: doc.affectedRecords.map(record => record.recordId),
      performedBy: doc.sourceDeviceId,
      performedAt: doc.createdAt,
      reason: doc.reason,
      isSynced: doc.status === 'completed',
    }));
  }

  async markOperationSynced(id: string): Promise<boolean> {
    return await this.markOperationSyncedPouch(id);
  }

  // PouchDB-specific methods
  async createMergeOperationPouch(
    fromPatientId: string,
    toPatientId: string,
    recordIds: string[],
    performedBy: string,
    reason?: string
  ): Promise<SyncOperationDocument> {
    try {
      const storage = this.storage.getPouchService();

      const affectedRecords = recordIds.map(recordId => ({
        recordId,
        patientId: fromPatientId,
        action: 'moved' as const
      }));

      const syncDoc = await storage.createDocument({
        type: 'sync_operation',
        operationType: 'merge',
        affectedRecords,
        sourceDeviceId: performedBy,
        targetDeviceId: toPatientId,
        reason,
        status: 'pending' as const,
        createdBy: performedBy,
      } as Omit<SyncOperationDocument, '_id' | '_rev' | 'createdAt' | 'updatedAt' | 'contentHash'>);

      return syncDoc as SyncOperationDocument;
    } catch (error) {
      console.error('Failed to create merge sync operation:', error);
      throw new Error('Failed to create merge sync operation');
    }
  }

  async createSplitOperationPouch(
    patientId: string,
    recordIds: string[],
    performedBy: string,
    reason?: string
  ): Promise<SyncOperationDocument> {
    try {
      const storage = this.storage.getPouchService();

      const affectedRecords = recordIds.map(recordId => ({
        recordId,
        patientId,
        action: 'moved' as const
      }));

      const syncDoc = await storage.createDocument({
        type: 'sync_operation',
        operationType: 'split',
        affectedRecords,
        sourceDeviceId: performedBy,
        reason,
        status: 'pending' as const,
        createdBy: performedBy,
      } as Omit<SyncOperationDocument, '_id' | '_rev' | 'createdAt' | 'updatedAt' | 'contentHash'>);

      return syncDoc as SyncOperationDocument;
    } catch (error) {
      console.error('Failed to create split sync operation:', error);
      throw new Error('Failed to create split sync operation');
    }
  }

  async getOperationPouch(id: string): Promise<SyncOperationDocument | null> {
    try {
      const storage = this.storage.getPouchService();
      return await storage.getDocument<SyncOperationDocument>(id);
    } catch (error) {
      console.error('Failed to get sync operation:', error);
      throw new Error('Failed to get sync operation');
    }
  }

  async getAllOperations(): Promise<SyncOperationDocument[]> {
    try {
      const storage = this.storage.getPouchService();
      const operations = await storage.findDocuments<SyncOperationDocument>(
        { type: 'sync_operation' }
      );
      // Sort by creation date, newest first
      return operations.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    } catch (error) {
      console.error('Failed to get all sync operations:', error);
      throw new Error('Failed to get all sync operations');
    }
  }

  async getUnsyncedOperationsPouch(): Promise<SyncOperationDocument[]> {
    try {
      const storage = this.storage.getPouchService();
      const operations = await storage.findDocuments<SyncOperationDocument>({
        type: 'sync_operation',
        status: 'pending'
      });
      // Sort by creation date, oldest first
      return operations.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
    } catch (error) {
      console.error('Failed to get unsynced operations:', error);
      throw new Error('Failed to get unsynced operations');
    }
  }

  async updateOperationStatus(id: string, status: 'pending' | 'in_progress' | 'completed' | 'failed', errorDetails?: string): Promise<SyncOperationDocument> {
    try {
      const storage = this.storage.getPouchService();

      const updatedOperation = await storage.updateDocument(id, {
        status,
        errorDetails,
        updatedAt: new Date(),
      } as Partial<SyncOperationDocument>);

      return updatedOperation as SyncOperationDocument;
    } catch (error) {
      console.error('Failed to update operation status:', error);
      throw new Error('Failed to update operation status');
    }
  }

  async markOperationSyncedPouch(id: string): Promise<boolean> {
    try {
      await this.updateOperationStatus(id, 'completed');
      return true;
    } catch (error) {
      console.error('Failed to mark operation as synced:', error);
      return false;
    }
  }

  async deleteOperation(id: string): Promise<boolean> {
    try {
      const storage = this.storage.getPouchService();
      return await storage.deleteDocument(id);
    } catch (error) {
      console.error('Failed to delete sync operation:', error);
      throw new Error('Failed to delete sync operation');
    }
  }

  async getOperationsByPatient(patientId: string): Promise<SyncOperationDocument[]> {
    try {
      const storage = this.storage.getPouchService();
      const allOperations = await this.getAllOperations();

      return allOperations.filter(operation =>
        operation.affectedRecords.some(record => record.patientId === patientId)
      );
    } catch (error) {
      console.error('Failed to get operations by patient:', error);
      throw new Error('Failed to get operations by patient');
    }
  }

  async getOperationsByDevice(deviceId: string): Promise<SyncOperationDocument[]> {
    try {
      const storage = this.storage.getPouchService();
      const operations = await storage.findDocuments<SyncOperationDocument>({
        type: 'sync_operation',
        sourceDeviceId: deviceId
      });
      // Sort by creation date, newest first
      return operations.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    } catch (error) {
      console.error('Failed to get operations by device:', error);
      throw new Error('Failed to get operations by device');
    }
  }
}