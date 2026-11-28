/**
 * MMKV Storage Service
 *
 * A simple, fast storage implementation using MMKV for React Native.
 * Based on the proven pattern in LocalTrashService.ts.
 */

import { BaseDocument, generateContentHash, generateDocumentId } from '../types/pouchdb';

// MMKV interface matching the LocalTrashService pattern
interface MMKVInstance {
  getString(key: string): string | undefined;
  set(key: string, value: string): void;
  delete(key: string): void;
  clearAll(): void;
}

let mmkvInstance: MMKVInstance | null = null;

function getMMKV(): MMKVInstance {
  if (mmkvInstance) {
    return mmkvInstance;
  }

  try {
    // Dynamically require MMKV for React Native
    const MMKVModule = require('react-native-mmkv');
    if (MMKVModule?.MMKV) {
      const instance: MMKVInstance = new MMKVModule.MMKV();
      mmkvInstance = instance;
      console.log('MMKV initialized successfully');
      return instance;
    }
  } catch (error) {
    console.error('Failed to initialize MMKV:', error);
    throw new Error('MMKV is not available. Ensure react-native-mmkv is installed and linked.');
  }

  throw new Error('MMKV module not found');
}

// Storage keys
const STORAGE_KEYS = {
  DOCUMENTS: 'medmesh_documents',
  INDEXES: 'medmesh_indexes',
} as const;

// Type-safe document store
type DocumentStore = Record<string, BaseDocument>;
type IndexStore = Record<string, string[]>; // document type -> array of document IDs

export class MMKVStorageService {
  private static instance: MMKVStorageService;
  private mmkv: MMKVInstance;
  private initialized = false;

  private constructor() {
    this.mmkv = getMMKV();
  }

  static getInstance(): MMKVStorageService {
    if (!MMKVStorageService.instance) {
      MMKVStorageService.instance = new MMKVStorageService();
    }
    return MMKVStorageService.instance;
  }

  async initialize(): Promise<void> {
    if (this.initialized) {
      return;
    }

    try {
      // Initialize indexes if they don't exist
      const indexes = this.getIndexes();
      if (!indexes) {
        this.setIndexes({});
      }

      // Initialize documents store if it doesn't exist
      const documents = this.getDocuments();
      if (!documents) {
        this.setDocuments({});
      }

      this.initialized = true;
      console.log('MMKV Storage Service initialized successfully');
    } catch (error) {
      console.error('MMKV Storage Service initialization failed:', error);
      throw error;
    }
  }

  // Document operations

  async createImmutableRecord<T extends BaseDocument>(
    baseDocument: Omit<T, '_id' | '_rev' | 'createdAt' | 'updatedAt' | 'contentHash'>,
    parentHash?: string
  ): Promise<T> {
    if (!this.initialized) {
      throw new Error('Storage service not initialized');
    }

    const now = new Date();
    const content = JSON.stringify(baseDocument);
    const contentHash = await generateContentHash(content);
    const documentId = generateDocumentId(baseDocument.type, contentHash);

    // Check if record with same content already exists
    const existingDoc = await this.getDocument<T>(documentId);
    if (existingDoc) {
      return existingDoc;
    }

    const docToSave: T = {
      ...baseDocument,
      _id: documentId,
      contentHash,
      parentHash,
      createdAt: now,
      updatedAt: now,
    } as T;

    // Save to storage
    const documents = this.getDocuments();
    documents[documentId] = docToSave;
    this.setDocuments(documents);

    // Update index
    this.addToIndex(baseDocument.type, documentId);

    return docToSave;
  }

  async createDocument<T extends BaseDocument>(
    document: Omit<T, '_id' | '_rev' | 'createdAt' | 'updatedAt' | 'contentHash'>
  ): Promise<T> {
    if (!this.initialized) {
      throw new Error('Storage service not initialized');
    }

    const now = new Date();
    const content = JSON.stringify(document);
    const contentHash = await generateContentHash(content);
    const documentId = generateDocumentId(document.type, contentHash);

    // Check if document with same content already exists
    const existingDoc = await this.getDocument<T>(documentId);
    if (existingDoc) {
      return existingDoc;
    }

    const docToSave: T = {
      ...document,
      _id: documentId,
      contentHash,
      createdAt: now,
      updatedAt: now,
    } as T;

    // Save to storage
    const documents = this.getDocuments();
    documents[documentId] = docToSave;
    this.setDocuments(documents);

    // Update index
    this.addToIndex(document.type, documentId);

    return docToSave;
  }

  async getDocument<T extends BaseDocument>(id: string): Promise<T | null> {
    if (!this.initialized) {
      throw new Error('Storage service not initialized');
    }

    const documents = this.getDocuments();
    return (documents[id] as T) || null;
  }

  async findDocuments<T extends BaseDocument>(
    selector: any,
    options?: any
  ): Promise<T[]> {
    if (!this.initialized) {
      throw new Error('Storage service not initialized');
    }

    console.log('[MMKV DEBUG] findDocuments called with selector:', JSON.stringify(selector));

    const documents = this.getDocuments();
    let results: BaseDocument[] = Object.values(documents);

    console.log('[MMKV DEBUG] Total documents in storage:', results.length);
    console.log('[MMKV DEBUG] All document IDs:', Object.keys(documents));

    // Log all medical records
    const allMedicalRecords = results.filter(doc => doc.type === 'medical_record');
    console.log('[MMKV DEBUG] All medical records:', JSON.stringify(allMedicalRecords, null, 2));

    // Apply selector filters
    if (selector.type) {
      results = results.filter(doc => doc.type === selector.type);
      console.log('[MMKV DEBUG] After type filter, results:', results.length);
    }

    if (selector.isActive !== undefined) {
      results = results.filter(doc => (doc as any).isActive === selector.isActive);
      console.log('[MMKV DEBUG] After isActive filter, results:', results.length);
    }

    if (selector.patientId) {
      console.log('[MMKV DEBUG] Filtering by patientId:', selector.patientId);
      console.log('[MMKV DEBUG] Document patientIds:', results.map(doc => ({
        id: doc._id,
        patientId: (doc as any).patientId,
        type: doc.type
      })));
      results = results.filter(doc => (doc as any).patientId === selector.patientId);
      console.log('[MMKV DEBUG] After patientId filter, results:', results.length);
    }

    if (selector.author?.id) {
      results = results.filter(doc => (doc as any).author?.id === selector.author.id);
      console.log('[MMKV DEBUG] After author.id filter, results:', results.length);
    }

    // Apply limit
    if (options?.limit) {
      results = results.slice(0, options.limit);
    }

    // Apply sorting (default to createdAt descending)
    if (options?.sort || !options?.sort) {
      results.sort((a, b) => {
        const aTime = new Date(a.createdAt).getTime();
        const bTime = new Date(b.createdAt).getTime();
        return bTime - aTime; // Descending
      });
    }

    console.log('[MMKV DEBUG] Final results:', results.length);

    return results as T[];
  }

  async updateDocument<T extends BaseDocument>(
    id: string,
    updates: Partial<T>
  ): Promise<T> {
    if (!this.initialized) {
      throw new Error('Storage service not initialized');
    }

    const documents = this.getDocuments();
    const existingDoc = documents[id];

    if (!existingDoc) {
      throw new Error(`Document ${id} not found`);
    }

    const updatedDoc: T = {
      ...existingDoc,
      ...updates,
      updatedAt: new Date(),
    } as T;

    documents[id] = updatedDoc;
    this.setDocuments(documents);

    return updatedDoc;
  }

  async deleteDocument(id: string): Promise<boolean> {
    if (!this.initialized) {
      throw new Error('Storage service not initialized');
    }

    const documents = this.getDocuments();
    const doc = documents[id];

    if (!doc) {
      return false;
    }

    // Remove from storage
    delete documents[id];
    this.setDocuments(documents);

    // Remove from index
    this.removeFromIndex(doc.type, id);

    return true;
  }

  // User-specific operations
  async getDeviceUser(): Promise<BaseDocument | null> {
    if (!this.initialized) {
      throw new Error('Storage service not initialized');
    }

    const users = await this.findDocuments<BaseDocument>({
      type: 'user',
      isActive: true,
    }, { limit: 1 });

    return users[0] || null;
  }

  // Sync operations
  async getUnsyncedDocuments(): Promise<BaseDocument[]> {
    if (!this.initialized) {
      throw new Error('Storage service not initialized');
    }

    const documents = this.getDocuments();
    return Object.values(documents).filter(doc => doc.contentHash);
  }

  async getDocumentsForSync(lastSyncTimestamp?: number): Promise<BaseDocument[]> {
    if (!this.initialized) {
      throw new Error('Storage service not initialized');
    }

    const documents = this.getDocuments();
    let results = Object.values(documents);

    if (lastSyncTimestamp) {
      results = results.filter(doc => {
        const updatedAt = new Date(doc.updatedAt).getTime();
        return updatedAt > lastSyncTimestamp;
      });
    }

    return results;
  }

  // Database maintenance
  async compact(): Promise<void> {
    if (!this.initialized) {
      throw new Error('Storage service not initialized');
    }

    // MMKV doesn't need compaction like PouchDB
    // But we can clean up old revisions if we implement them
    console.log('MMKV compact: no-op (MMKV handles this internally)');
  }

  async getInfo(): Promise<{ doc_count: number; disk_size: number; adapter: string }> {
    if (!this.initialized) {
      throw new Error('Storage service not initialized');
    }

    const documents = this.getDocuments();
    const docCount = Object.keys(documents).length;

    // Estimate size (rough calculation)
    const dataSize = JSON.stringify(documents).length;

    return {
      doc_count: docCount,
      disk_size: dataSize,
      adapter: 'mmkv',
    };
  }

  async close(): Promise<void> {
    // MMKV doesn't need to be closed
    this.initialized = false;
  }

  async clear(): Promise<void> {
    if (!this.initialized) {
      throw new Error('Storage service not initialized');
    }

    this.setDocuments({});
    this.setIndexes({});
  }

  // Utility methods
  isInitialized(): boolean {
    return this.initialized;
  }

  getDatabase(): MMKVStorageService {
    return this;
  }

  getPouchService(): MMKVStorageService {
    return this;
  }

  // Private helper methods

  private getDocuments(): DocumentStore {
    const raw = this.mmkv.getString(STORAGE_KEYS.DOCUMENTS);
    if (!raw) {
      return {};
    }

    try {
      return JSON.parse(raw) as DocumentStore;
    } catch (error) {
      console.error('Failed to parse documents from MMKV:', error);
      return {};
    }
  }

  private setDocuments(documents: DocumentStore): void {
    this.mmkv.set(STORAGE_KEYS.DOCUMENTS, JSON.stringify(documents));
  }

  private getIndexes(): IndexStore | null {
    const raw = this.mmkv.getString(STORAGE_KEYS.INDEXES);
    if (!raw) {
      return null;
    }

    try {
      return JSON.parse(raw) as IndexStore;
    } catch (error) {
      console.error('Failed to parse indexes from MMKV:', error);
      return null;
    }
  }

  private setIndexes(indexes: IndexStore): void {
    this.mmkv.set(STORAGE_KEYS.INDEXES, JSON.stringify(indexes));
  }

  private addToIndex(documentType: string, documentId: string): void {
    const indexes = this.getIndexes() || {};
    if (!indexes[documentType]) {
      indexes[documentType] = [];
    }
    if (!indexes[documentType].includes(documentId)) {
      indexes[documentType].push(documentId);
    }
    this.setIndexes(indexes);
  }

  private removeFromIndex(documentType: string, documentId: string): void {
    const indexes = this.getIndexes();
    if (!indexes || !indexes[documentType]) {
      return;
    }
    indexes[documentType] = indexes[documentType].filter(id => id !== documentId);
    this.setIndexes(indexes);
  }
}

export default MMKVStorageService;
