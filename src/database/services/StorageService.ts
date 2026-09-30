/**
 * Platform-Agnostic Storage Service
 *
 * Provides a unified interface for data persistence across platforms:
 * - Web: Uses PouchDB with IndexedDB
 * - Mobile (React Native): Uses MMKV
 */

import { BaseDocument } from '../types/pouchdb';
import { DatabaseService as PouchDatabaseService } from './PouchDatabaseService';
import { MMKVStorageService } from './MMKVStorageService';

// Platform detection utility
function isReactNative(): boolean {
  return typeof navigator !== 'undefined' && navigator.product === 'ReactNative';
}

// Common interface for both storage implementations
interface IStorageService {
  initialize(): Promise<void>;
  createDocument<T extends BaseDocument>(
    document: Omit<T, '_id' | '_rev' | 'createdAt' | 'updatedAt' | 'contentHash'>
  ): Promise<T>;
  createImmutableRecord<T extends BaseDocument>(
    baseDocument: Omit<T, '_id' | '_rev' | 'createdAt' | 'updatedAt' | 'contentHash'>,
    parentHash?: string
  ): Promise<T>;
  getDocument<T extends BaseDocument>(id: string): Promise<T | null>;
  findDocuments<T extends BaseDocument>(selector: any, options?: any): Promise<T[]>;
  updateDocument<T extends BaseDocument>(id: string, updates: Partial<T>): Promise<T>;
  deleteDocument(id: string): Promise<boolean>;
  getDeviceUser(): Promise<BaseDocument | null>;
  getUnsyncedDocuments(): Promise<BaseDocument[]>;
  getDocumentsForSync(lastSyncTimestamp?: number): Promise<BaseDocument[]>;
  compact(): Promise<void>;
  getInfo(): Promise<any>;
  close(): Promise<void>;
  clear(): Promise<void>;
  isInitialized(): boolean;
}

/**
 * Unified Storage Service that delegates to the appropriate platform implementation
 */
export class StorageService implements IStorageService {
  private static instance: StorageService;
  private backend: IStorageService;
  private platform: 'web' | 'mobile';

  private constructor() {
    if (isReactNative()) {
      this.backend = MMKVStorageService.getInstance() as unknown as IStorageService;
      this.platform = 'mobile';
      console.log('Storage Service: Using MMKV for mobile');
    } else {
      this.backend = PouchDatabaseService.getInstance();
      this.platform = 'web';
      console.log('Storage Service: Using PouchDB for web');
    }
  }

  static getInstance(): StorageService {
    if (!StorageService.instance) {
      StorageService.instance = new StorageService();
    }
    return StorageService.instance;
  }

  static createInstance(dbName?: string): StorageService {
    // Create a new instance with custom database name (for testing)
    const service = new StorageService();
    if (service.platform === 'web') {
      service.backend = PouchDatabaseService.createInstance(dbName || 'medmesh_test');
    }
    return service;
  }

  async initialize(): Promise<void> {
    await this.backend.initialize();
  }

  async createDocument<T extends BaseDocument>(
    document: Omit<T, '_id' | '_rev' | 'createdAt' | 'updatedAt' | 'contentHash'>
  ): Promise<T> {
    return this.backend.createDocument<T>(document);
  }

  async createImmutableRecord<T extends BaseDocument>(
    baseDocument: Omit<T, '_id' | '_rev' | 'createdAt' | 'updatedAt' | 'contentHash'>,
    parentHash?: string
  ): Promise<T> {
    // Both DatabaseService and MMKVStorageService have createImmutableRecord
    return this.backend.createImmutableRecord<T>(baseDocument, parentHash);
  }

  async getDocument<T extends BaseDocument>(id: string): Promise<T | null> {
    return this.backend.getDocument<T>(id);
  }

  async findDocuments<T extends BaseDocument>(
    selector: any,
    options?: any
  ): Promise<T[]> {
    return this.backend.findDocuments<T>(selector, options);
  }

  async updateDocument<T extends BaseDocument>(
    id: string,
    updates: Partial<T>
  ): Promise<T> {
    return this.backend.updateDocument<T>(id, updates);
  }

  async deleteDocument(id: string): Promise<boolean> {
    return this.backend.deleteDocument(id);
  }

  async getDeviceUser(): Promise<BaseDocument | null> {
    return this.backend.getDeviceUser();
  }

  async getUnsyncedDocuments(): Promise<BaseDocument[]> {
    return this.backend.getUnsyncedDocuments();
  }

  async getDocumentsForSync(lastSyncTimestamp?: number): Promise<BaseDocument[]> {
    return this.backend.getDocumentsForSync(lastSyncTimestamp);
  }

  async compact(): Promise<void> {
    return this.backend.compact();
  }

  async getInfo(): Promise<any> {
    return this.backend.getInfo();
  }

  async close(): Promise<void> {
    return this.backend.close();
  }

  async clear(): Promise<void> {
    return this.backend.clear();
  }

  isInitialized(): boolean {
    return this.backend.isInitialized();
  }

  // Platform-specific methods

  getPlatform(): 'web' | 'mobile' {
    return this.platform;
  }

  getBackend(): PouchDatabaseService | MMKVStorageService {
    return this.backend as PouchDatabaseService | MMKVStorageService;
  }

  // Convenience method for accessing the pouch service (backward compatibility)
  getPouchService(): this {
    return this;
  }
}

export default StorageService;
