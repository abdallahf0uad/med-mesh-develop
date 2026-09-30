import { StorageService } from '../services/StorageService';
import { SyncMetadataDocument, SyncMetadataRepository as SyncMetadataRepositoryInterface } from '../types/pouchdb';
import { SyncMetadata, SyncMetadataRepository as StandardSyncMetadataRepository } from '../types';
import { generateDocumentId } from '../types/pouchdb';

export class PouchSyncMetadataRepository implements StandardSyncMetadataRepository {
  private storage: StorageService;

  constructor() {
    this.storage = StorageService.getInstance();
  }

  // Standard interface methods
  async createMetadata(recordId: string, recordType: string): Promise<SyncMetadata> {
    const metadataDoc = await this.createMetadataPouch([recordId], recordType, 'pending');

    // Convert SyncMetadataDocument to SyncMetadata interface
    return {
      id: parseInt(metadataDoc._id.split('_')[1] || '0'),
      recordId,
      recordType: recordType as 'medical_record' | 'sync_operation',
      syncStatus: 'pending',
    };
  }

  async updateSyncStatus(recordId: string, status: string, targetDevice?: string): Promise<boolean> {
    try {
      // Find the metadata document for this record
      const storage = this.storage.getPouchService();
      const metadataDocs = await storage.findDocuments<SyncMetadataDocument>({
        type: 'sync_metadata',
        syncedRecords: recordId
      });

      if (metadataDocs.length === 0) {
        // Create metadata if it doesn't exist
        await this.createMetadataPouch([recordId], 'unknown', status as any);
        return true;
      }

      // Update the existing metadata
      const metadataDoc = metadataDocs[0];
      await this.updateSyncStatusPouch(metadataDoc._id, status as any, targetDevice);

      return true;
    } catch (error) {
      console.error('Failed to update sync status:', error);
      return false;
    }
  }

  async getUnsyncedItems(): Promise<SyncMetadata[]> {
    const metadataDocs = await this.getUnsyncedItemsPouch();
    return metadataDocs.map(doc => ({
      id: parseInt(doc._id.split('_')[1] || '0'),
      recordId: doc.syncedRecords[0] || '',
      recordType: 'medical_record', // Default type, could be enhanced
      lastSynced: doc.syncTimestamp,
      syncTargetDevice: doc.targetDeviceId,
      syncStatus: doc.syncStatus === 'completed' ? 'synced' :
                  doc.syncStatus === 'in_progress' ? 'pending' :
                  doc.syncStatus,
    }));
  }

  async markItemSynced(recordId: string, targetDevice: string): Promise<boolean> {
    return await this.markItemSyncedPouch(recordId, targetDevice);
  }

  // PouchDB-specific methods
  async createMetadataPouch(
    recordIds: string[],
    targetDeviceId: string,
    syncStatus: 'pending' | 'in_progress' | 'completed' | 'failed' = 'pending'
  ): Promise<SyncMetadataDocument> {
    try {
      const storage = this.storage.getPouchService();

      const syncSessionId = generateDocumentId('sync_session');
      const metadataDoc = await storage.createDocument({
        type: 'sync_metadata',
        syncSessionId,
        syncedRecords: recordIds,
        targetDeviceId,
        syncStatus,
        syncTimestamp: new Date(),
        createdBy: targetDeviceId,
      } as Omit<SyncMetadataDocument, '_id' | '_rev' | 'createdAt' | 'updatedAt' | 'contentHash'>);

      return metadataDoc as SyncMetadataDocument;
    } catch (error) {
      console.error('Failed to create sync metadata:', error);
      throw new Error('Failed to create sync metadata');
    }
  }

  async getMetadataBySession(sessionId: string): Promise<SyncMetadataDocument | null> {
    try {
      const storage = this.storage.getPouchService();
      const metadataDocs = await storage.findDocuments<SyncMetadataDocument>({
        type: 'sync_metadata',
        syncSessionId: sessionId
      });

      return metadataDocs.length > 0 ? metadataDocs[0] : null;
    } catch (error) {
      console.error('Failed to get metadata by session:', error);
      throw new Error('Failed to get metadata by session');
    }
  }

  async getAllMetadata(): Promise<SyncMetadataDocument[]> {
    try {
      const storage = this.storage.getPouchService();
      const metadata = await storage.findDocuments<SyncMetadataDocument>(
        { type: 'sync_metadata' }
      );
      // Sort by sync timestamp, newest first
      return metadata.sort((a, b) => new Date(b.syncTimestamp).getTime() - new Date(a.syncTimestamp).getTime());
    } catch (error) {
      console.error('Failed to get all sync metadata:', error);
      throw new Error('Failed to get all sync metadata');
    }
  }

  async getUnsyncedItemsPouch(): Promise<SyncMetadataDocument[]> {
    try {
      const storage = this.storage.getPouchService();
      const metadata = await storage.findDocuments<SyncMetadataDocument>({
        type: 'sync_metadata',
        syncStatus: 'pending'
      });
      // Sort by sync timestamp, oldest first
      return metadata.sort((a, b) => new Date(a.syncTimestamp).getTime() - new Date(b.syncTimestamp).getTime());
    } catch (error) {
      console.error('Failed to get unsynced items:', error);
      throw new Error('Failed to get unsynced items');
    }
  }

  async getItemsByDevice(targetDeviceId: string): Promise<SyncMetadataDocument[]> {
    try {
      const storage = this.storage.getPouchService();
      const metadata = await storage.findDocuments<SyncMetadataDocument>({
        type: 'sync_metadata',
        targetDeviceId
      });
      // Sort by sync timestamp, newest first
      return metadata.sort((a, b) => new Date(b.syncTimestamp).getTime() - new Date(a.syncTimestamp).getTime());
    } catch (error) {
      console.error('Failed to get items by device:', error);
      throw new Error('Failed to get items by device');
    }
  }

  async updateSyncStatusPouch(
    sessionId: string,
    status: 'pending' | 'in_progress' | 'completed' | 'failed',
    errorDetails?: string
  ): Promise<SyncMetadataDocument> {
    try {
      const storage = this.storage.getPouchService();

      const updatedMetadata = await storage.updateDocument(sessionId, {
        syncStatus: status,
        errorDetails,
        updatedAt: new Date(),
        ...(status === 'completed' && { syncTimestamp: new Date() })
      } as Partial<SyncMetadataDocument>);

      return updatedMetadata as SyncMetadataDocument;
    } catch (error) {
      console.error('Failed to update sync status:', error);
      throw new Error('Failed to update sync status');
    }
  }

  async markItemSyncedPouch(recordId: string, targetDevice: string): Promise<boolean> {
    try {
      // Find the metadata document for this record
      const storage = this.storage.getPouchService();
      const metadataDocs = await storage.findDocuments<SyncMetadataDocument>({
        type: 'sync_metadata',
        syncedRecords: recordId,
        targetDeviceId: targetDevice
      });

      if (metadataDocs.length === 0) {
        // Create metadata if it doesn't exist
        await this.createMetadataPouch([recordId], targetDevice, 'completed');
        return true;
      }

      // Update the existing metadata
      const metadataDoc = metadataDocs[0];
      await this.updateSyncStatusPouch(metadataDoc._id, 'completed');

      return true;
    } catch (error) {
      console.error('Failed to mark item as synced:', error);
      return false;
    }
  }

  async deleteMetadata(sessionId: string): Promise<boolean> {
    try {
      const storage = this.storage.getPouchService();
      return await storage.deleteDocument(sessionId);
    } catch (error) {
      console.error('Failed to delete sync metadata:', error);
      throw new Error('Failed to delete sync metadata');
    }
  }

  async getSyncStatistics(): Promise<{
    totalSessions: number;
    completedSessions: number;
    pendingSessions: number;
    failedSessions: number;
    totalRecordsSynced: number;
  }> {
    try {
      const allMetadata = await this.getAllMetadata();

      const totalSessions = allMetadata.length;
      const completedSessions = allMetadata.filter(m => m.syncStatus === 'completed').length;
      const pendingSessions = allMetadata.filter(m => m.syncStatus === 'pending').length;
      const failedSessions = allMetadata.filter(m => m.syncStatus === 'failed').length;
      const totalRecordsSynced = allMetadata
        .filter(m => m.syncStatus === 'completed')
        .reduce((sum, m) => sum + m.syncedRecords.length, 0);

      return {
        totalSessions,
        completedSessions,
        pendingSessions,
        failedSessions,
        totalRecordsSynced
      };
    } catch (error) {
      console.error('Failed to get sync statistics:', error);
      throw new Error('Failed to get sync statistics');
    }
  }

  async cleanupOldMetadata(daysToKeep: number = 30): Promise<number> {
    try {
      const storage = this.storage.getPouchService();
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);

      const allMetadata = await this.getAllMetadata();
      const oldMetadata = allMetadata.filter(m => new Date(m.syncTimestamp) < cutoffDate);

      let deletedCount = 0;
      for (const metadata of oldMetadata) {
        try {
          await storage.deleteDocument(metadata._id);
          deletedCount++;
        } catch (error) {
          console.warn(`Failed to delete old metadata ${metadata._id}:`, error);
        }
      }

      return deletedCount;
    } catch (error) {
      console.error('Failed to cleanup old metadata:', error);
      throw new Error('Failed to cleanup old metadata');
    }
  }
}