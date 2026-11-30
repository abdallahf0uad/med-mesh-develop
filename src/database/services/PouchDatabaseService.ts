// PouchDB with deferred imports to avoid React Native web bundling issues
import {
  DATABASE_INDEXES,
  BaseDocument,
  generateContentHash,
  generateDocumentId
} from '../types/pouchdb';
import { ImmutableRecordService } from './ImmutableRecordService';

// Platform detection utility
function isReactNative(): boolean {
  return typeof navigator !== 'undefined' && navigator.product === 'ReactNative';
}

type StorageLike = {
  getItem: (key: string) => string | null;
};

type PouchInitResult = {
  PouchDB: any;
  adapter?: string;
};

const POUCH_ADAPTERS = {
  ASYNC_STORAGE: 'asyncstorage',
  INDEXED_DB: 'indexeddb',
} as const;

/**
 * Unwraps the `default` export chain of a dynamically imported module.
 *
 * Bundlers disagree about how many `default` layers an ES module has after
 * interop, so `import('x')` can yield the plugin itself, `{ default: plugin }`
 * or even `{ default: { default: plugin } }`. Passing the wrapper to
 * `PouchDB.plugin()` silently registers nothing, which then surfaces later as
 * "Invalid Adapter: asyncstorage".
 */
function unwrapModuleDefault(module: unknown): any {
  let value: any = module;

  for (let depth = 0; depth < 3; depth += 1) {
    if (value && typeof value === 'object' && 'default' in value) {
      value = value.default;
    } else {
      break;
    }
  }

  return value;
}


function getLocalStorageSafe(): StorageLike | null {
  try {
    if (typeof globalThis === 'undefined') {
      return null;
    }

    const storage = (globalThis as { localStorage?: StorageLike }).localStorage;
    if (storage && typeof storage.getItem === 'function') {
      return storage;
    }
  } catch {
    // Ignore storage access errors (e.g. unsupported environments).
  }

  return null;
}

async function initializePouchDB(): Promise<PouchInitResult> {
  try {
    // Load PouchDB modules at runtime to avoid "self is not defined" errors
    const PouchDB = unwrapModuleDefault(await import('pouchdb-browser'));
    const FindPlugin = unwrapModuleDefault(await import('pouchdb-find'));

    // Enable find plugin first
    PouchDB.plugin(FindPlugin);

    if (isReactNative()) {
      // React Native environment - use explicit AsyncStorage adapter
      try {
        // Ensure async storage dependency exists in runtime.
        await import('@react-native-async-storage/async-storage');

        const AsyncStorageAdapterModule = await import('pouchdb-adapter-asyncstorage');
        const AsyncStorageAdapter = unwrapModuleDefault(AsyncStorageAdapterModule);

        // `pouchdb-adapter-asyncstorage` decides whether it may register itself
        // by calling `valid()`, which still checks the long-removed
        // `require('react-native').AsyncStorage` export. On modern React Native
        // that returns false, `PouchDB.adapter()` silently skips the
        // registration, and the first query fails with
        // "Invalid Adapter: asyncstorage". Force the legacy check to pass while
        // the plugin registers, then restore the original implementation.
        const originalAdapterRegistration = PouchDB.adapter;
        PouchDB.adapter = function registerAdapterWithForcedValidity(
          id: string,
          adapterObject: any,
          addToPreferredAdapters?: boolean
        ) {
          if (adapterObject && typeof adapterObject.valid === 'function') {
            adapterObject.valid = () => true;
          }
          return originalAdapterRegistration.call(
            PouchDB,
            id,
            adapterObject,
            addToPreferredAdapters
          );
        };

        try {
          PouchDB.plugin(AsyncStorageAdapter);
        } finally {
          PouchDB.adapter = originalAdapterRegistration;
        }

        if (!PouchDB.adapters?.[POUCH_ADAPTERS.ASYNC_STORAGE]) {
          throw new Error('The asyncstorage adapter did not register itself.');
        }

        console.log('PouchDB initialized with explicit AsyncStorage adapter for React Native');
        return {
          PouchDB,
          adapter: POUCH_ADAPTERS.ASYNC_STORAGE,
        };
      } catch (error) {
        throw new Error(
          `AsyncStorage adapter initialization failed. Ensure both @react-native-async-storage/async-storage and pouchdb-adapter-asyncstorage are installed. ${String(error)}`
        );
      }
    } else {
      // Web environment - try to use IndexedDB adapter
      try {
        const IndexedDBAdapter = (await import('pouchdb-adapter-indexeddb')).default;
        PouchDB.plugin(IndexedDBAdapter);
        console.log('PouchDB initialized with IndexedDB adapter');
        return {
          PouchDB,
          adapter: POUCH_ADAPTERS.INDEXED_DB,
        };
      } catch (error) {
        console.warn('Failed to load IndexedDB adapter, using default:', error);
        console.log('PouchDB initialized with default browser adapter');
        return { PouchDB };
      }
    }
  } catch (error) {
    console.error('Failed to initialize PouchDB:', error);
    throw error;
  }
}

export class DatabaseService {
  private static instance: DatabaseService;
  private db: any | null = null;
  private immutableService: ImmutableRecordService;
  private initialized = false;
  private readonly DB_NAME: string;

  constructor(dbName?: string) {
    this.immutableService = ImmutableRecordService.getInstance();
    this.DB_NAME = dbName || this.getDatabaseName();
  }

  static getInstance(): DatabaseService {
    if (!DatabaseService.instance) {
      DatabaseService.instance = new DatabaseService();
    }
    return DatabaseService.instance;
  }

  static createInstance(dbName: string): DatabaseService {
    // Create a new instance with custom database name (for testing)
    return new DatabaseService(dbName);
  }

  private getDatabaseName(): string {
    // 1. Environment variable override (for testing)
    if (typeof process !== 'undefined' && process.env?.DB_NAME) {
      return process.env.DB_NAME;
    }

    // 2. localStorage for manual testing/debugging
    const localStorage = getLocalStorageSafe();
    if (localStorage) {
      const envOverride = localStorage.getItem('medmesh_db_env');
      if (envOverride) {
        return `medmesh_${envOverride}`;
      }
    }

    // 3. Auto-detect test/debug environments
    if (typeof window !== 'undefined' && typeof window.location?.href === 'string') {
      const url = window.location.href;
      if (url.includes('debug') || url.includes('test')) {
        return 'medmesh_test';
      }
    }

    // 4. Default production database
    return 'medmesh_pouchdb';
  }

  async initialize(): Promise<void> {
    if (this.initialized) return;

    try {
      // Initialize PouchDB with platform-specific configuration
      const { PouchDB, adapter } = await initializePouchDB();

      // Create database instance with auto-compaction settings
      const dbConfig: any = {
        auto_compaction: true,
        revs_limit: 3, // Keep last 3 revisions for immutable records
        // Let PouchDB auto-select the best available adapter for each platform
        // IndexedDB will be automatically selected in web environments with the plugin
      };
      if (adapter) {
        dbConfig.adapter = adapter;
      }

      this.db = new PouchDB(this.DB_NAME, dbConfig);

      // Create indexes for efficient querying
      await this.createIndexes();
      
      // Initialize with default user if none exists
      await this.initializeDefaultUser();
      
      this.initialized = true;
      const info = await this.db.info();
      const activeAdapter = (info as any).adapter || adapter || 'unknown';
      console.log(`PouchDB initialized successfully with ${activeAdapter} adapter`);
    } catch (error) {
      console.error('PouchDB initialization failed:', error);
      throw error;
    }
  }

  private async createIndexes(): Promise<void> {
    if (!this.db) return;

    for (const indexDef of DATABASE_INDEXES) {
      try {
        await this.db.createIndex({
          index: indexDef.index,
          name: indexDef.name,
        });
      } catch (error) {
        console.warn(`Failed to create index ${indexDef.name}:`, error);
      }
    }
  }

  private async initializeDefaultUser(): Promise<void> {
    if (!this.db) return;

    try {
      const deviceUser = await this.getDeviceUser();
      if (!deviceUser) {
        // Create default device user
        const deviceId = this.generateDeviceId();
        const userDoc: any = {
          _id: generateDocumentId('user'),
          type: 'user',
          firstName: 'Device',
          lastName: 'User',
          role: 'doctor', // Default to doctor for self-recording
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

  private generateDeviceId(): string {
    // Generate a deterministic-ish device id when userAgent exists, with RN-safe fallback.
    if (typeof navigator !== 'undefined' && navigator.userAgent) {
      const userAgent = navigator.userAgent;

      if (typeof btoa === 'function') {
        try {
          return 'device_' + btoa(userAgent).replace(/[^a-zA-Z0-9]/g, '').substring(0, 16);
        } catch {
          // Fall through to non-btoa fallback below.
        }
      }

      const normalized = userAgent.replace(/[^a-zA-Z0-9]/g, '');
      if (normalized.length > 0) {
        return 'device_' + normalized.substring(0, 16);
      }
    }

    return 'device_' + Math.random().toString(36).substring(2);
  }

  // Generic document operations
  async createDocument<T extends BaseDocument>(
    document: Omit<T, '_id' | '_rev' | 'createdAt' | 'updatedAt' | 'contentHash'>
  ): Promise<T> {
    if (!this.db) {
      throw new Error('Database not initialized');
    }

    const now = new Date();
    const content = JSON.stringify(document);
    const contentHash = await generateContentHash(content);
    
    const docToSave = {
      ...document,
      _id: generateDocumentId(document.type, contentHash),
      contentHash,
      createdAt: now,
      updatedAt: now,
    };

    const result = await this.db.put(docToSave);
    return { ...docToSave, _rev: result.rev } as T;
  }

  async getDocument<T extends BaseDocument>(id: string): Promise<T | null> {
    if (!this.db) {
      throw new Error('Database not initialized');
    }

    try {
      const doc = (await this.db.get(id)) as T;
      return doc;
    } catch (error) {
      if ((error as any).status === 404) {
        return null;
      }
      throw error;
    }
  }

  async updateDocument<T extends BaseDocument>(
    id: string,
    updates: Partial<T>
  ): Promise<T> {
    if (!this.db) {
      throw new Error('Database not initialized');
    }

    const existingDoc = (await this.db.get(id)) as T;
    const updatedDoc = {
      ...existingDoc,
      ...updates,
      updatedAt: new Date(),
    };

    const result = await this.db.put(updatedDoc);
    return { ...updatedDoc, _rev: result.rev } as T;
  }

  async deleteDocument(id: string): Promise<boolean> {
    if (!this.db) {
      throw new Error('Database not initialized');
    }

    try {
      const doc = await this.db.get(id);
      await this.db.remove(doc);
      return true;
    } catch (error) {
      if ((error as any).status === 404) {
        return false;
      }
      throw error;
    }
  }

  // Query operations using Mango query
  async findDocuments<T extends BaseDocument>(
    selector: any,
    options?: any
  ): Promise<T[]> {
    if (!this.db) {
      throw new Error('Database not initialized');
    }

    const result = await this.db.find({
      selector,
      ...options,
    });

    return result.docs as T[];
  }

  // User-specific operations
  async getDeviceUser(): Promise<BaseDocument | null> {
    if (!this.db) {
      throw new Error('Database not initialized');
    }

    const result = await this.db.find({
      selector: {
        type: 'user',
        isActive: true,
      },
      limit: 1,
    });

    return result.docs[0] || null;
  }

  // Immutable record creation
  async createImmutableRecord<T extends BaseDocument>(
    baseDocument: Omit<T, '_id' | '_rev' | 'createdAt' | 'updatedAt' | 'contentHash'>,
    parentHash?: string
  ): Promise<T> {
    if (!this.db) {
      throw new Error('Database not initialized');
    }

    const contentHash = await this.immutableService.generateContentHash(baseDocument);
    const documentId = this.immutableService.generateDocumentId(baseDocument.type, contentHash);
    
    // Check if record with same content already exists
    const existingDoc = await this.getDocument<T>(documentId);
    if (existingDoc) {
      return existingDoc;
    }

    const docToSave = {
      ...baseDocument,
      _id: documentId,
      contentHash,
      parentHash,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const result = await this.db.put(docToSave);
    return { ...docToSave, _rev: result.rev } as T;
  }

  // Sync operations
  async syncWithRemote(remoteUrl: string, options?: PouchDB.Replication.SyncOptions): Promise<void> {
    if (!this.db) {
      throw new Error('Database not initialized');
    }

    await this.db.sync(remoteUrl, {
      live: true,
      retry: true,
      ...options,
    });
  }

  async getChanges(since?: number | string): Promise<PouchDB.Core.ChangesResponse<any>> {
    if (!this.db) {
      throw new Error('Database not initialized');
    }

    return this.db.changes({
      since: since || 0,
      include_docs: true,
      conflicts: true,
    });
  }

  // Sync-specific methods
  async getUnsyncedDocuments(): Promise<BaseDocument[]> {
    if (!this.db) {
      throw new Error('Database not initialized');
    }

    // Get documents that haven't been synced with any device
    // For now, return all documents with contentHash (our unsynced marker)
    // In a real implementation, this would check sync metadata
    const unsyncedDocs = await this.findDocuments<BaseDocument>({
      type: { $exists: true },
      contentHash: { $exists: true }
    });

    return unsyncedDocs;
  }

  async getDocumentsForSync(lastSyncTimestamp?: number): Promise<BaseDocument[]> {
    if (!this.db) {
      throw new Error('Database not initialized');
    }

    const selector: any = {
      type: { $exists: true },
      contentHash: { $exists: true }
    };

    if (lastSyncTimestamp) {
      selector.updatedAt = { $gt: new Date(lastSyncTimestamp) };
    }

    return this.findDocuments<BaseDocument>(selector);
  }

  // Database maintenance
  async compact(): Promise<void> {
    if (!this.db) {
      throw new Error('Database not initialized');
    }

    await this.db.compact();
  }

  async getInfo(): Promise<PouchDB.Core.DatabaseInfo> {
    if (!this.db) {
      throw new Error('Database not initialized');
    }

    return this.db.info();
  }

  async close(): Promise<void> {
    if (this.db) {
      await this.db.close();
      this.db = null;
      this.initialized = false;
    }
  }

  async clear(): Promise<void> {
    if (!this.db) {
      throw new Error('Database not initialized');
    }

    const docs = await this.findDocuments<BaseDocument>(
      { type: { $exists: true } },
      { fields: ['_id', '_rev'] }
    );

    for (const doc of docs) {
      await this.db.remove(doc);
    }
  }

  // Utility methods
  isInitialized(): boolean {
    return this.initialized;
  }

  getDatabase(): PouchDB.Database | null {
    return this.db;
  }

  getPouchService(): DatabaseService {
    return this;
  }
}

// The class has always been named `DatabaseService` internally, but callers
// (tests, documentation) refer to it as `PouchDatabaseService`. Export both
// names so imports resolve instead of failing with "no exported member".
export { DatabaseService as PouchDatabaseService };
export default DatabaseService;
