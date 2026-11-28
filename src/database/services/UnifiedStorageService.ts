/**
 * Unified Storage Service
 *
 * This implementation provides a unified storage approach using PouchDB
 * that works consistently across all platforms (web, iOS, Android).
 *
 * Key Features:
 * - Web: IndexedDB for persistent browser storage
 * - Mobile: AsyncStorage for cross-platform compatibility (iOS/Android)
 * - Consistent behavior and performance characteristics
 * - Simplified debugging and testing
 */

import {
  BaseDocument,
  DATABASE_INDEXES,
  generateContentHash,
  generateDocumentId
} from '../types/pouchdb';

// Polyfill IndexedDB for non-browser environments
if (typeof window === 'undefined') {
  // Node.js environment - use fake-indexeddb
  try {
    const { FakeIndexedDB } = require('fake-indexeddb');
    const { FDBKeyRange } = require('fake-indexeddb/lib/FDBKeyRange');

    // Set up globals for PouchDB
    (global as any).indexedDB = new FakeIndexedDB();
    (global as any).IDBKeyRange = FDBKeyRange;
    (global as any).IDBCursor = require('fake-indexeddb/lib/IDBCursor');
    (global as any).IDBTransaction = require('fake-indexeddb/lib/IDBTransaction');
  } catch (error) {
    console.warn('Failed to load fake-indexeddb polyfill:', error);
  }
}

// Platform detection utility
function isReactNative(): boolean {
  return typeof navigator !== 'undefined' && navigator.product === 'ReactNative';
}

type PouchInitResult = {
  PouchDB: any;
  adapter?: string;
};

const POUCH_ADAPTERS = {
  ASYNC_STORAGE: 'asyncstorage',
  INDEXED_DB: 'indexeddb',
} as const;

async function initializePouchDB(): Promise<PouchInitResult> {
  if (isReactNative()) {
    // React Native environment - use AsyncStorage
    try {
      const PouchDB = (await import('pouchdb-browser')).default;
      const FindPlugin = (await import('pouchdb-find')).default;

      // Enable find plugin
      PouchDB.plugin(FindPlugin);

      // Use explicit AsyncStorage adapter for deterministic mobile behavior.
      await import('@react-native-async-storage/async-storage');
      const AsyncStorageAdapterModule = await import('pouchdb-adapter-asyncstorage');
      const AsyncStorageAdapter = (AsyncStorageAdapterModule as any).default ?? AsyncStorageAdapterModule;
      PouchDB.plugin(AsyncStorageAdapter);

      console.log('PouchDB initialized with explicit AsyncStorage adapter for React Native');
      return {
        PouchDB,
        adapter: POUCH_ADAPTERS.ASYNC_STORAGE,
      };
    } catch (error) {
      console.error('Failed to initialize PouchDB:', error);
      throw error;
    }
  } else {
    // Web environment - use IndexedDB
    try {
      const PouchDB = (await import('pouchdb-browser')).default;
      const FindPlugin = (await import('pouchdb-find')).default;

      // Enable plugins
      PouchDB.plugin(FindPlugin);

      console.log('PouchDB initialized with IndexedDB adapter for web');
      return {
        PouchDB,
        adapter: POUCH_ADAPTERS.INDEXED_DB,
      };
    } catch (error) {
      console.error('Failed to initialize PouchDB with browser adapters:', error);
      throw error;
    }
  }
}

export interface StorageMetrics {
  documentCount: number;
  storageSize: number; // MB
  indexCount: number;
  lastCompactTime?: Date;
  avgQueryTime: number; // milliseconds
}

export interface QueryOptions {
  limit?: number;
  skip?: number;
  sort?: any[];
  fields?: string[];
  useIndex?: string;
}

export interface SyncPackage {
  documents: BaseDocument[];
  metadata: {
    deviceId: string;
    timestamp: Date;
    documentCount: number;
    totalSize: number;
    contentHashes: string[];
  };
}

/**
 * Unified Storage Service using IndexedDB across all platforms
 */
export class UnifiedStorageService {
  private static instance: UnifiedStorageService;
  private db: any = null;
  private initialized = false;
  private readonly DB_NAME = 'medmesh_unified_storage';
  private queryMetrics: number[] = [];

  // Performance optimization caches
  private documentCache = new Map<string, BaseDocument>();
  private queryCache = new Map<string, BaseDocument[]>();
  private maxCacheSize = 1000;

  private constructor() {}

  static getInstance(): UnifiedStorageService {
    if (!UnifiedStorageService.instance) {
      UnifiedStorageService.instance = new UnifiedStorageService();
    }
    return UnifiedStorageService.instance;
  }

  /**
   * Initialize the unified storage service
   */
  async initialize(): Promise<void> {
    if (this.initialized) {
      return;
    }

    try {
      // Initialize PouchDB with platform-specific configuration
      const { PouchDB, adapter } = await initializePouchDB();

      // Create PouchDB instance with platform-appropriate adapter
      const dbConfig: any = {
        auto_compaction: true,
        revs_limit: 3, // Keep last 3 revisions for immutable records
        purge_retries: 3
      };

      if (adapter) {
        dbConfig.adapter = adapter;
      }
      if (adapter === POUCH_ADAPTERS.INDEXED_DB) {
        dbConfig.size = 50; // Estimated database size in MB for web
      }

      this.db = new PouchDB(this.DB_NAME, dbConfig);

      // Create optimized indexes for our document types
      await this.createOptimizedIndexes();

      // Initialize with default user if none exists
      await this.initializeDefaultUser();

      // Set up change listeners for cache invalidation
      this.setupChangeListeners();

      this.initialized = true;
      const info = await this.getStorageInfo();
      const adapterName = (info as { adapter?: string }).adapter || adapter || 'unknown';
      console.log(`Unified Storage Service initialized successfully with ${adapterName}`);

      // Log storage information
      console.log('Storage info:', info);

    } catch (error) {
      console.error('Unified Storage Service initialization failed:', error);
      throw new Error(`Failed to initialize unified storage: ${error}`);
    }
  }

  /**
   * Create optimized indexes for common query patterns
   */
  private async createOptimizedIndexes(): Promise<void> {
    if (!this.db) return;

    const optimizedIndexes = [
      // Primary document type index
      {
        ddoc: '_design/optimized',
        name: 'type-index',
        index: { fields: ['type'] }
      },

      // Patient-specific indexes
      {
        ddoc: '_design/patients',
        name: 'patient-search',
        index: { fields: ['type', 'name', 'createdAt'] }
      },
      {
        ddoc: '_design/patients',
        name: 'patient-record-count',
        index: { fields: ['type', 'recordCount'] }
      },

      // Medical record indexes
      {
        ddoc: '_design/medical-records',
        name: 'record-patient-index',
        index: { fields: ['type', 'patientId', 'createdAt'] }
      },
      {
        ddoc: '_design/medical-records',
        name: 'record-author-index',
        index: { fields: ['type', 'author.id', 'createdAt'] }
      },
      {
        ddoc: '_design/medical-records',
        name: 'record-content-index',
        index: { fields: ['type', 'content.type', 'createdAt'] }
      },
      {
        ddoc: '_design/medical-records',
        name: 'record-sync-index',
        index: { fields: ['type', 'contentHash', 'createdAt'] }
      },

      // Sync operation indexes
      {
        ddoc: '_design/sync',
        name: 'sync-operation-index',
        index: { fields: ['type', 'status', 'createdAt'] }
      },

      // Content hash index for deduplication
      {
        ddoc: '_design/deduplication',
        name: 'content-hash-index',
        index: { fields: ['type', 'contentHash'] }
      },

      // Created timestamp index for time-based queries
      {
        ddoc: '_design/temporal',
        name: 'created-at-index',
        index: { fields: ['type', 'createdAt'] }
      }
    ];

    for (const indexDef of optimizedIndexes) {
      try {
        await this.db.createIndex({
          index: indexDef.index,
          name: indexDef.name,
          ddoc: indexDef.ddoc
        });
        console.log(`Created optimized index: ${indexDef.name}`);
      } catch (error) {
        console.warn(`Failed to create index ${indexDef.name}:`, error);
      }
    }
  }

  /**
   * Initialize default device user
   */
  private async initializeDefaultUser(): Promise<void> {
    if (!this.db) return;

    try {
      const existingUsers = await this.db.find({
        selector: { type: 'user', isActive: true },
        limit: 1
      });

      if (existingUsers.docs.length === 0) {
        const deviceId = this.generateDeviceId();
        const userDoc = {
          _id: generateDocumentId('user'),
          type: 'user',
          firstName: 'Device',
          lastName: 'User',
          role: 'doctor',
          deviceId,
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
          createdBy: deviceId,
        };

        await this.db.put(userDoc);
        console.log('Created default device user:', deviceId);
      }
    } catch (error) {
      console.error('Failed to initialize default user:', error);
    }
  }

  /**
   * Generate unique device ID
   */
  private generateDeviceId(): string {
    if (typeof navigator !== 'undefined' && navigator.userAgent) {
      // Browser environment
      const userAgent = navigator.userAgent;
      const timestamp = Date.now();
      const random = Math.random().toString(36).substring(2);
      return `device_${btoa(userAgent).substring(0, 8)}_${timestamp}_${random}`;
    } else if (typeof process !== 'undefined') {
      // Node.js environment
      const os = require('os');
      return `device_${os.hostname()}_${os.platform()}_${Date.now()}`;
    } else {
      // Fallback
      return `device_${Date.now()}_${Math.random().toString(36).substring(2)}`;
    }
  }

  /**
   * Setup change listeners for cache invalidation
   */
  private setupChangeListeners(): void {
    if (!this.db) return;

    this.db.changes({
      since: 'now',
      live: true
    }).on('change', (change: any) => {
      // Invalidate caches when documents change
      this.documentCache.delete(change.id);

      // Clear query cache since data might have changed
      this.queryCache.clear();
    });
  }

  /**
   * Create a new document with content-based deduplication
   */
  async createDocument<T extends BaseDocument>(
    document: Omit<T, '_id' | '_rev' | 'createdAt' | 'updatedAt' | 'contentHash'>
  ): Promise<T> {
    if (!this.initialized) {
      throw new Error('Storage service not initialized');
    }

    const startTime = performance.now();

    try {
      const now = new Date();
      const content = JSON.stringify(document);
      const contentHash = await generateContentHash(content);

      // Generate content-based ID for deduplication
      const documentId = generateDocumentId(document.type, contentHash);

      // Check if document with same content already exists
      const existingDoc = await this.getDocument<T>(documentId);
      if (existingDoc) {
        console.log(`Document with content already exists: ${documentId}`);
        return existingDoc;
      }

      const docToSave = {
        ...document,
        _id: documentId,
        contentHash,
        createdAt: now,
        updatedAt: now,
      };

      const result = await this.db.put(docToSave);
      const savedDoc = { ...docToSave, _rev: result.rev } as T;

      // Cache the document
      this.cacheDocument(savedDoc);

      // Track query performance
      this.trackQueryPerformance(performance.now() - startTime);

      return savedDoc;
    } catch (error) {
      console.error('Failed to create document:', error);
      throw error;
    }
  }

  /**
   * Get a single document by ID
   */
  async getDocument<T extends BaseDocument>(id: string): Promise<T | null> {
    if (!this.initialized) {
      throw new Error('Storage service not initialized');
    }

    // Check cache first
    const cached = this.documentCache.get(id) as T;
    if (cached) {
      return cached;
    }

    const startTime = performance.now();

    try {
      const doc = (await this.db.get(id)) as T;

      // Cache the document
      this.cacheDocument(doc);

      this.trackQueryPerformance(performance.now() - startTime);

      return doc;
    } catch (error: any) {
      if (error.status === 404) {
        return null;
      }
      throw error;
    }
  }

  /**
   * Query documents with advanced options
   */
  async findDocuments<T extends BaseDocument>(
    selector: any,
    options: QueryOptions = {}
  ): Promise<T[]> {
    if (!this.initialized) {
      throw new Error('Storage service not initialized');
    }

    // Create cache key for the query
    const cacheKey = JSON.stringify({ selector, options });
    const cached = this.queryCache.get(cacheKey) as T[];
    if (cached) {
      return cached;
    }

    const startTime = performance.now();

    try {
      const query: any = {
        selector,
        ...options
      };

      // Use specified index if provided
      if (options.useIndex) {
        query.use_index = options.useIndex;
      }

      const result = await this.db.find(query);
      const documents = result.docs as T[];

      // Cache the results (if not too large)
      if (documents.length < 100) {
        this.queryCache.set(cacheKey, documents);
      }

      this.trackQueryPerformance(performance.now() - startTime);

      return documents;
    } catch (error) {
      console.error('Failed to find documents:', error);
      throw error;
    }
  }

  /**
   * Update a document (creates new version for immutable records)
   */
  async updateDocument<T extends BaseDocument>(
    id: string,
    updates: Partial<T>
  ): Promise<T> {
    if (!this.initialized) {
      throw new Error('Storage service not initialized');
    }

    const startTime = performance.now();

    try {
      const existingDoc = (await this.db.get(id)) as T;
      const updatedDoc = {
        ...existingDoc,
        ...updates,
        updatedAt: new Date(),
      };

      const result = await this.db.put(updatedDoc);
      const finalDoc = { ...updatedDoc, _rev: result.rev } as T;

      // Update cache
      this.cacheDocument(finalDoc);
      this.queryCache.clear(); // Clear query cache as data changed

      this.trackQueryPerformance(performance.now() - startTime);

      return finalDoc;
    } catch (error) {
      console.error('Failed to update document:', error);
      throw error;
    }
  }

  /**
   * Delete a document
   */
  async deleteDocument(id: string): Promise<boolean> {
    if (!this.initialized) {
      throw new Error('Storage service not initialized');
    }

    try {
      const doc = await this.db.get(id);
      await this.db.remove(doc);

      // Remove from caches
      this.documentCache.delete(id);
      this.queryCache.clear();

      return true;
    } catch (error: any) {
      if (error.status === 404) {
        return false;
      }
      console.error('Failed to delete document:', error);
      throw error;
    }
  }

  /**
   * Get documents that need to be synced
   */
  async getUnsyncedDocuments(): Promise<BaseDocument[]> {
    if (!this.initialized) {
      throw new Error('Storage service not initialized');
    }

    // Get all documents with contentHash (our marker for unsynced)
    const unsyncedDocs = await this.findDocuments<BaseDocument>({
      type: { $exists: true },
      contentHash: { $exists: true }
    });

    return unsyncedDocs;
  }

  /**
   * Prepare sync package for another device
   */
  async prepareSyncPackage(deviceId: string): Promise<SyncPackage> {
    if (!this.initialized) {
      throw new Error('Storage service not initialized');
    }

    const unsyncedDocs = await this.getUnsyncedDocuments();
    const totalSize = JSON.stringify(unsyncedDocs).length;
    const contentHashes = unsyncedDocs.map(doc => doc.contentHash!).filter(Boolean);

    return {
      documents: unsyncedDocs,
      metadata: {
        deviceId,
        timestamp: new Date(),
        documentCount: unsyncedDocs.length,
        totalSize,
        contentHashes
      }
    };
  }

  /**
   * Process received sync package
   */
  async processSyncPackage(syncPackage: SyncPackage): Promise<{
    added: number;
    duplicates: number;
    errors: number;
  }> {
    if (!this.initialized) {
      throw new Error('Storage service not initialized');
    }

    let added = 0;
    let duplicates = 0;
    let errors = 0;

    console.log(`Processing sync package with ${syncPackage.documents.length} documents`);

    for (const doc of syncPackage.documents) {
      try {
        // Check if document already exists (deduplication)
        const existing = await this.getDocument(doc._id);
        if (existing) {
          duplicates++;
          continue;
        }

        // Create new document
        await this.db.put(doc);
        added++;
      } catch (error) {
        console.error('Failed to process sync document:', error);
        errors++;
      }
    }

    // Clear caches after sync
    this.queryCache.clear();

    console.log(`Sync processing complete: ${added} added, ${duplicates} duplicates, ${errors} errors`);

    return { added, duplicates, errors };
  }

  /**
   * Get storage information and metrics
   */
  async getStorageInfo(): Promise<StorageMetrics> {
    if (!this.initialized) {
      throw new Error('Storage service not initialized');
    }

    const info = await this.db.info();
    const avgQueryTime = this.queryMetrics.length > 0
      ? this.queryMetrics.reduce((sum, time) => sum + time, 0) / this.queryMetrics.length
      : 0;

    return {
      documentCount: info.doc_count,
      storageSize: Math.round(info.disk_size / 1024 / 1024 * 100) / 100, // MB
      indexCount: info.indexes || 0,
      avgQueryTime: Math.round(avgQueryTime * 100) / 100
    };
  }

  /**
   * Compact database to free up space
   */
  async compact(): Promise<void> {
    if (!this.initialized) {
      throw new Error('Storage service not initialized');
    }

    console.log('Starting database compaction...');
    const startTime = performance.now();

    await this.db.compact();

    const duration = performance.now() - startTime;
    console.log(`Database compaction completed in ${duration.toFixed(2)}ms`);

    // Clear caches after compaction
    this.queryCache.clear();
    this.documentCache.clear();
  }

  /**
   * Clear all data (for testing/reset)
   */
  async clear(): Promise<void> {
    if (!this.initialized) {
      throw new Error('Storage service not initialized');
    }

    console.log('Clearing all data...');

    const docs = await this.findDocuments<BaseDocument>(
      { type: { $exists: true } },
      { fields: ['_id', '_rev'] }
    );

    for (const doc of docs) {
      await this.db.remove(doc);
    }

    // Clear caches
    this.queryCache.clear();
    this.documentCache.clear();

    console.log(`Cleared ${docs.length} documents`);
  }

  /**
   * Close database connection
   */
  async close(): Promise<void> {
    if (this.db) {
      await this.db.close();
      this.db = null;
      this.initialized = false;

      // Clear caches
      this.queryCache.clear();
      this.documentCache.clear();
    }
  }

  /**
   * Check if service is initialized
   */
  isInitialized(): boolean {
    return this.initialized;
  }

  /**
   * Get underlying PouchDB instance (for advanced operations)
   */
  getDatabase(): any {
    return this.db;
  }

  // Private helper methods

  private cacheDocument<T extends BaseDocument>(doc: T): void {
    // Implement LRU cache eviction
    if (this.documentCache.size >= this.maxCacheSize) {
      // Remove oldest entry (simple FIFO for now)
      const firstKey = this.documentCache.keys().next().value;
      if (firstKey !== undefined) this.documentCache.delete(firstKey);
    }

    this.documentCache.set(doc._id, doc);
  }

  private trackQueryPerformance(duration: number): void {
    this.queryMetrics.push(duration);

    // Keep only last 100 metrics
    if (this.queryMetrics.length > 100) {
      this.queryMetrics.shift();
    }
  }
}

/**
 * Factory function to create unified storage service
 */
export async function createUnifiedStorageService(): Promise<UnifiedStorageService> {
  const service = UnifiedStorageService.getInstance();
  await service.initialize();
  return service;
}

// Export the service as default
export default UnifiedStorageService;
