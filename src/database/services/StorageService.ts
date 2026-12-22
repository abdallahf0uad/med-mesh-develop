/**
 * Platform-Agnostic Storage Service
 *
 * Unified storage decision (PROMPT 2):
 * - PouchDB is the single storage backend on ALL platforms.
 * - Web: PouchDB with the IndexedDB adapter.
 * - React Native (iOS / Android): PouchDB with the AsyncStorage adapter.
 *
 * There is no second storage implementation anymore - this service is the only
 * entry point used by the app, the repositories and the sync layer.
 */

import { BaseDocument } from '../types/pouchdb';
import { DatabaseService } from './PouchDatabaseService';

// Platform detection utility
function isReactNative(): boolean {
  return typeof navigator !== 'undefined' && navigator.product === 'ReactNative';
}

// Common interface for the storage implementation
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
  getAllDocsPage<T extends BaseDocument>(options: {
    prefix: string;
    limit?: number;
    startAfterId?: string | null;
  }): Promise<{ docs: T[]; lastId: string | null; hasMore: boolean }>;
  getAllDocumentsPage<T extends BaseDocument>(options?: {
    limit?: number;
    startAfterId?: string | null;
  }): Promise<{ docs: T[]; lastId: string | null; hasMore: boolean }>;
  findDocumentsPage<T extends BaseDocument>(
    selector: any,
    options?: { limit?: number; bookmark?: string | null; sort?: any[]; useIndex?: string | string[] }
  ): Promise<{ docs: T[]; bookmark: string | null; hasMore: boolean }>;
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
 * Unified Storage Service - the single entry point for persistence.
 *
 * Delegates to the PouchDB-backed `DatabaseService`, which uses IndexedDB on
 * web and AsyncStorage on React Native.
 */
export class StorageService implements IStorageService {
  private static instance: StorageService;
  private backend: DatabaseService;
  private platform: 'web' | 'mobile';

  private constructor() {
    this.backend = DatabaseService.getInstance();
    this.platform = isReactNative() ? 'mobile' : 'web';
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
    service.backend = DatabaseService.createInstance(dbName || 'medmesh_test');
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

  async getAllDocsPage<T extends BaseDocument>(options: {
    prefix: string;
    limit?: number;
    startAfterId?: string | null;
  }): Promise<{ docs: T[]; lastId: string | null; hasMore: boolean }> {
    return this.backend.getAllDocsPage<T>(options);
  }

  async getAllDocumentsPage<T extends BaseDocument>(options?: {
    limit?: number;
    startAfterId?: string | null;
  }): Promise<{ docs: T[]; lastId: string | null; hasMore: boolean }> {
    return this.backend.getAllDocumentsPage<T>(options);
  }

  async findDocumentsPage<T extends BaseDocument>(
    selector: any,
    options?: { limit?: number; bookmark?: string | null; sort?: any[]; useIndex?: string | string[] }
  ): Promise<{ docs: T[]; bookmark: string | null; hasMore: boolean }> {
    return this.backend.findDocumentsPage<T>(selector, options);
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

  getBackend(): DatabaseService {
    return this.backend;
  }
}

export default StorageService;
