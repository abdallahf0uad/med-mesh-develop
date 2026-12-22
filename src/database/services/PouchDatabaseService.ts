// PouchDB with deferred imports to avoid React Native web bundling issues
import {
  DATABASE_INDEXES,
  BaseDocument,
  PatientDocument,
} from '../types/pouchdb';
import { generateContentHash, generateDocumentId } from '../../utils/contentHash';
import { buildPatientSearchName } from '../../utils/patientSearch';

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


/**
 * `pouchdb-adapter-asyncstorage@6.4.1` ignores `opts.keys` in `_allDocs()`:
 * `allDocs({ keys: [...] })` returns every document in the database instead of
 * the requested keys. PouchDB's map/reduce indexer calls `allDocs({ keys })`
 * to reload the entries a document emitted previously; receiving unrelated
 * rows makes it tombstone every other document's index entries, so indexes
 * silently return nothing after a second document is updated.
 *
 * Wraps the adapter constructor so `_allDocs()` honours `keys` (in order,
 * including `not_found` rows) by issuing key-filtered lookups.
 */
export function withAllDocsKeysSupport(adapter: any): any {
  if (typeof adapter !== 'function' || adapter.__medmeshAllDocsKeysPatched) {
    return adapter;
  }

  const PatchedAdapter: any = function (this: any, dbOpts: any, constructorCallback: any) {
    adapter.call(this, dbOpts, (error: any, api: any) => {
      if (!error && api && typeof api._allDocs === 'function') {
        const originalAllDocs = api._allDocs;
        api._allDocs = function allDocsWithKeys(opts: any, callback: any) {
          if (!opts || !Array.isArray(opts.keys)) {
            return originalAllDocs.call(api, opts, callback);
          }

          const keys: string[] = opts.keys;
          if (keys.length === 0) {
            return originalAllDocs.call(api, { ...opts, keys: undefined, limit: 0 }, callback);
          }

          const rows: any[] = new Array(keys.length);
          let remaining = keys.length;
          let totalRows = 0;
          let finished = false;

          keys.forEach((key: string, index: number) => {
            const singleOpts = { ...opts, key, skip: 0 };
            delete singleOpts.keys;
            delete singleOpts.limit;

            originalAllDocs.call(api, singleOpts, (lookupError: any, result: any) => {
              if (finished) {
                return;
              }
              if (lookupError) {
                finished = true;
                callback(lookupError);
                return;
              }

              if (result) {
                totalRows = typeof result.total_rows === 'number' ? result.total_rows : totalRows;
                rows[index] = (result.rows && result.rows[0]) || { key, error: 'not_found' };
              } else {
                rows[index] = { key, error: 'not_found' };
              }

              remaining -= 1;
              if (remaining === 0) {
                finished = true;
                callback(null, { total_rows: totalRows, offset: 0, rows });
              }
            });
          });
        };
      }

      constructorCallback(error, api);
    });
  };

  PatchedAdapter.use_prefix = adapter.use_prefix;
  PatchedAdapter.valid = () => true;
  PatchedAdapter.__medmeshAllDocsKeysPatched = true;
  return PatchedAdapter;
}


/**
 * Re-exposes `@react-native-async-storage/async-storage` under the legacy
 * `react-native` `AsyncStorage` export that old PouchDB adapters still read.
 *
 * React Native >= 0.76 declares that export as a getter that throws on access,
 * so the property is only replaced after confirming it is unusable.
 */
function installLegacyAsyncStorageExport(asyncStorage: unknown): void {
  if (!asyncStorage) {
    return;
  }

  let reactNativeModule: Record<string, unknown> | undefined;

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    reactNativeModule = require('react-native');
  } catch {
    return;
  }

  if (!reactNativeModule) {
    return;
  }

  try {
    if ((reactNativeModule as { AsyncStorage?: unknown }).AsyncStorage) {
      return;
    }
  } catch {
    // The getter throws on modern React Native: fall through and replace it.
  }

  try {
    Object.defineProperty(reactNativeModule, 'AsyncStorage', {
      configurable: true,
      enumerable: false,
      get: () => asyncStorage,
    });
  } catch {
    // Older runtimes may not allow patching the module exports; the adapter
    // will surface the original error later if that happens.
  }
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
        const AsyncStorageModule = await import('@react-native-async-storage/async-storage');
        const AsyncStorage = unwrapModuleDefault(AsyncStorageModule);

        // `pouchdb-adapter-asyncstorage` was written before AsyncStorage was
        // removed from React Native core: every storage call reads
        // `require('react-native').AsyncStorage`, which now throws an
        // Invariant Violation and breaks database initialization. Re-point the
        // legacy export at the community package before loading the adapter.
        installLegacyAsyncStorageExport(AsyncStorage);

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
          const patchedAdapter = withAllDocsKeysSupport(adapterObject);
          if (patchedAdapter && typeof patchedAdapter.valid === 'function') {
            patchedAdapter.valid = () => true;
          }
          return originalAdapterRegistration.call(
            PouchDB,
            id,
            patchedAdapter,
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
  private initialized = false;
  private readonly DB_NAME: string;

  constructor(dbName?: string) {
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

      // Devices that ran an older build may hold Mango index views whose rows
      // were tombstoned by the AsyncStorage adapter's ignored `keys` option.
      // Their `lastSeq` is already current, so wipe the cached views once and
      // let them rebuild from the source documents on the next query.
      try {
        await this.rebuildCorruptedIndexViews();
      } catch (repairError) {
        console.warn('Index view repair skipped:', repairError);
      }

      // Initialize with default user if none exists
      await this.initializeDefaultUser();

      // One-time migration for patients created before PROMPT 5: add the
      // normalised `searchName` used by the index-backed search. Failures are
      // non-fatal, the app keeps working with the old un-indexed data.
      try {
        await this.backfillPatientSearchNames();
      } catch (migrationError) {
        console.warn('Patient search-name backfill skipped:', migrationError);
      }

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
          // Without an explicit ddoc PouchDB invents one, so `use_index`
          // lookups (e.g. ['medical-records', 'record-patient-index']) miss.
          ddoc: indexDef.ddoc,
        });
      } catch (error) {
        console.warn(`Failed to create index ${indexDef.name}:`, error);
      }
    }
  }

  private async rebuildCorruptedIndexViews(): Promise<void> {
    if (!this.db) return;

    const markerId = 'meta_index_keys_repair_v1';
    const marker = await this.getDocument<BaseDocument>(markerId);
    if (marker) return;

    const viewDbNames = new Set<string>();
    try {
      const indexesDoc = await this.db.get('_local/indexes');
      const views = indexesDoc && indexesDoc.views;
      if (views && typeof views === 'object') {
        Object.values(views).forEach((view: any) => {
          if (view && typeof view === 'object') {
            Object.keys(view).forEach((name) => viewDbNames.add(name));
          }
        });
      }
    } catch (error) {
      if ((error as any).status !== 404) throw error;
    }
    try {
      const depsDoc = await this.db.get('_local/_pouch_dependentDbs');
      const dependentDbs = depsDoc && depsDoc.dependentDbs;
      if (dependentDbs && typeof dependentDbs === 'object') {
        Object.keys(dependentDbs).forEach((name) => viewDbNames.add(name));
      }
    } catch (error) {
      if ((error as any).status !== 404) throw error;
    }

    const PouchDB = this.db.constructor;
    for (const name of viewDbNames) {
      try {
        const viewDb = new PouchDB(name, (this.db as any).__opts);
        await viewDb.destroy();
      } catch (error) {
        console.warn(`Failed to rebuild index view ${name}:`, error);
      }
    }

    await this.db.put({
      _id: markerId,
      type: 'meta',
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }

  private async initializeDefaultUser(): Promise<void> {
    // The app now requires an explicit sign-up (see AuthContext / AuthGate),
    // so we never seed a default account that could be used without a password.
    return;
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
    const contentHash = await generateContentHash(document);
    const documentId = generateDocumentId(document.type, contentHash);

    const docToSave = {
      ...document,
      _id: documentId,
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

  /**
   * Writes a full document received from a peer while preserving its `_id`
   * and metadata (unlike `createDocument`, which derives a new id from the
   * content hash).
   *
   * For mutable documents (patients) an incoming copy only replaces an
   * existing one when it has a newer `updatedAt`; immutable records keep the
   * copy already stored locally. A 409 conflict is resolved by re-reading the
   * winning revision so a concurrent sync cannot crash the session.
   */
  async putDocument<T extends BaseDocument>(document: T): Promise<T> {
    if (!this.db) {
      throw new Error('Database not initialized');
    }

    const { _rev: _ignoredRev, ...incoming } = document as any;
    if (!incoming._id) {
      throw new Error('Document is missing _id');
    }

    const existing = await this.getDocument<T>(incoming._id);
    if (existing) {
      const existingUpdated = new Date((existing as any).updatedAt ?? 0).getTime();
      const incomingUpdated = new Date((incoming as any).updatedAt ?? 0).getTime();
      if (incomingUpdated <= existingUpdated) {
        return existing;
      }

      const merged = {
        ...existing,
        ...incoming,
        _id: existing._id,
        _rev: (existing as any)._rev,
      };
      try {
        const result = await this.db.put(merged);
        return { ...merged, _rev: result.rev } as T;
      } catch (error) {
        if ((error as any).status === 409) {
          const latest = await this.getDocument<T>(incoming._id);
          if (latest) return latest;
        }
        throw error;
      }
    }

    try {
      const result = await this.db.put(incoming);
      return { ...incoming, _rev: result.rev } as T;
    } catch (error) {
      if ((error as any).status === 409) {
        const latest = await this.getDocument<T>(incoming._id);
        if (latest) return latest;
      }
      throw error;
    }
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

  /**
   * Paged `allDocs` read over a key prefix.
   *
   * Documents created by this service always have the shape
   * `<type>_<sha256>`, so a prefix like `patient_` selects one document type.
   * Only `limit` documents (plus one probe) are read per call; the caller keeps
   * just the pages it already displayed.
   */
  async getAllDocsPage<T extends BaseDocument>(options: {
    prefix: string;
    limit?: number;
    startAfterId?: string | null;
  }): Promise<{
    docs: T[];
    lastId: string | null;
    hasMore: boolean;
  }> {
    if (!this.db) {
      throw new Error('Database not initialized');
    }

    const limit = Math.max(1, options.limit ?? 20);
    const endkey = `${options.prefix}\ufff0`;
    const startAfterId = options.startAfterId || null;

    const result = await this.db.allDocs({
      include_docs: true,
      startkey: startAfterId || options.prefix,
      endkey,
      skip: startAfterId ? 1 : 0,
      // Read one extra row to know whether another page exists.
      limit: limit + 1,
    });

    const rows = result.rows as any[];
    // The probe row decides whether another page exists. Deleted rows still
    // advance the cursor, but are not returned as documents.
    const hasMore = rows.length > limit;
    const pageRows = hasMore ? rows.slice(0, limit) : rows;
    const docs = pageRows
      .filter((row) => row.doc && !row.doc._deleted)
      .map((row) => row.doc as T);

    return {
      docs,
      lastId: pageRows.length ? pageRows[pageRows.length - 1].id : null,
      hasMore,
    };
  }

  /**
   * Paged `allDocs` read over the whole database (excluding design documents).
   * Used by the encrypted backup/export feature.
   */
  async getAllDocumentsPage<T extends BaseDocument>(options?: {
    limit?: number;
    startAfterId?: string | null;
  }): Promise<{
    docs: T[];
    lastId: string | null;
    hasMore: boolean;
  }> {
    if (!this.db) {
      throw new Error('Database not initialized');
    }

    const limit = Math.max(1, options?.limit ?? 200);
    const startAfterId = options?.startAfterId || null;
    const allDocsOptions: any = {
      include_docs: true,
      limit: limit + 1,
    };
    if (startAfterId) {
      allDocsOptions.startkey = startAfterId;
      allDocsOptions.skip = 1;
    }

    const result = await this.db.allDocs(allDocsOptions);
    const rows = result.rows as any[];
    const hasMore = rows.length > limit;
    const pageRows = hasMore ? rows.slice(0, limit) : rows;
    const docs = pageRows
      .filter((row) => !String(row.id).startsWith('_design/'))
      .filter((row) => row.doc && !row.doc._deleted)
      .map((row) => row.doc as T);

    return {
      docs,
      lastId: pageRows.length ? pageRows[pageRows.length - 1].id : null,
      hasMore,
    };
  }

  /**
   * Paged Mango `find` using PouchDB's bookmark. Used where `allDocs` cannot
   * provide the ordering or filter (for example records of one patient sorted
   * by `createdAt`, or patient name search).
   */
  async findDocumentsPage<T extends BaseDocument>(
    selector: any,
    options?: {
      limit?: number;
      bookmark?: string | null;
      sort?: any[];
      useIndex?: string | string[];
    }
  ): Promise<{
    docs: T[];
    bookmark: string | null;
    hasMore: boolean;
  }> {
    if (!this.db) {
      throw new Error('Database not initialized');
    }

    const limit = Math.max(1, options?.limit ?? 20);
    const query: any = { selector, limit };
    if (options?.bookmark) {
      query.bookmark = options.bookmark;
    }
    if (options?.sort) {
      query.sort = options.sort;
    }
    if (options?.useIndex) {
      query.use_index = options.useIndex;
    }

    const result = await this.db.find(query);
    const docs = result.docs as T[];

    return {
      docs,
      bookmark: (result as any).bookmark ?? null,
      // A full page may still be the last one; the next call simply returns
      // an empty page. This avoids over-fetching and keeps bookmarks correct.
      hasMore: docs.length === limit,
    };
  }

  /**
   * Adds `searchName` to patient documents written before PROMPT 5. Runs once
   * per database, guarded by a marker document, and pages through `allDocs` so
   * memory stays bounded even with thousands of patients.
   */
  private async backfillPatientSearchNames(): Promise<void> {
    if (!this.db) return;

    const markerId = 'meta_patient_search_backfill_v1';
    const marker = await this.getDocument<BaseDocument>(markerId);
    if (marker) return;

    let startAfterId: string | null = null;
    for (;;) {
      const page: {
        docs: PatientDocument[];
        lastId: string | null;
        hasMore: boolean;
      } = await this.getAllDocsPage<PatientDocument>({
        prefix: 'patient_',
        limit: 200,
        startAfterId,
      });

      for (const patient of page.docs) {
        if (patient.searchName) continue;
        const searchName = buildPatientSearchName(patient);
        await this.db.put({ ...patient, searchName });
      }

      if (!page.hasMore || !page.lastId) break;
      startAfterId = page.lastId;
    }

    await this.db.put({
      _id: markerId,
      type: 'meta',
      createdAt: new Date(),
      updatedAt: new Date(),
    });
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

    const contentHash = await generateContentHash(baseDocument);
    const documentId = generateDocumentId(baseDocument.type, contentHash);
    
    // Check if record with same content already exists
    const existingDoc = await this.getDocument<T>(documentId);
    if (existingDoc) {
      return existingDoc;
    }

    // Never carry over the previous revision or timestamps: immutable versions
    // get a new _id, and PouchDB rejects a put whose _rev belongs to another
    // document. Keeping them here caused updateRecord() to fail with 409.
    const {
      _id: _ignoredId,
      _rev: _ignoredRev,
      createdAt: _ignoredCreatedAt,
      updatedAt: _ignoredUpdatedAt,
      contentHash: _ignoredContentHash,
      parentHash: _ignoredParentHash,
      ...cleanDocument
    } = baseDocument as any;

    const docToSave = {
      ...cleanDocument,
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
  // PROMPT 5: no continuous/live replication. A sync is a single, awaited
  // round trip so it cannot keep running in the background every second.
  async syncWithRemote(remoteUrl: string, options?: PouchDB.Replication.SyncOptions): Promise<void> {
    if (!this.db) {
      throw new Error('Database not initialized');
    }

    await this.db.sync(remoteUrl, {
      ...options,
      live: false,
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
}

// The single storage implementation lives in this module and is exported under
// the historical `PouchDatabaseService` alias so existing imports keep working.
export { DatabaseService as PouchDatabaseService };
export default DatabaseService;
