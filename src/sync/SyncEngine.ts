import { DatabaseService } from '../database/services/PouchDatabaseService';
import type {
  BaseDocument,
  MedicalRecordDocument,
  SyncMetadataDocument,
} from '../database/types/pouchdb';
import { createLocalSyncId } from './config';
import { computeDocumentSyncHash } from './syncHash';
import type {
  HashEntry,
  SyncMessageType,
  SyncResult,
  SyncSession,
  SyncTransport,
  SyncWireMessage,
} from './types';

const SHAREABLE_PREFIXES: { prefix: string; type: string }[] = [
  { prefix: 'patient_', type: 'patient' },
  { prefix: 'medical_record_', type: 'medical_record' },
];

const DOCS_PER_BATCH = 10;
const DEFAULT_TIMEOUT_MS = 30000;

interface LocalSnapshot {
  docsById: Map<string, BaseDocument>;
  docsByHash: Map<string, BaseDocument>;
  hashById: Map<string, string>;
  entries: HashEntry[];
  hashes: Set<string>;
}

interface ActiveSync {
  id: string;
  peerId: string;
  role: 'initiator' | 'responder';
  session: SyncSession;
  snapshot: LocalSnapshot;
  peerHashes: Map<string, HashEntry>;
  peerHashesReceived: boolean;
  requestedFromPeer: Map<string, HashEntry>;
  requestedHashes: Set<string>;
  receivedIds: Set<string>;
  receivedHashes: Set<string>;
  sentIds: string[];
  sentHashes: Set<string>;
  peerRequestHandled: boolean;
  sentDataComplete: boolean;
  peerDataCompleteReceived: boolean;
  completeSent: boolean;
  completeRequested: boolean;
  finalizing: boolean;
  completed: boolean;
  resolve: ((result: SyncResult) => void) | null;
  reject: ((error: Error) => void) | null;
  timer: ReturnType<typeof setTimeout> | null;
  timeoutMs: number;
}

export interface SyncEngineOptions {
  db: DatabaseService;
  transport: SyncTransport;
  deviceId?: string;
  userId?: string;
  timeoutMs?: number;
  onSessionChange?: (session: SyncSession) => void;
}

export class SyncEngine {
  private db: DatabaseService;
  private transport: SyncTransport;
  private deviceId: string;
  private userId: string;
  private timeoutMs: number;
  private onSessionChange?: (session: SyncSession) => void;
  private currentSession: SyncSession | null = null;
  private active: ActiveSync | null = null;
  private unsubscribers: (() => void)[] = [];
  private messageQueue: Promise<void> = Promise.resolve();
  private disposed = false;

  constructor(options: SyncEngineOptions) {
    this.db = options.db;
    this.transport = options.transport;
    this.deviceId = options.deviceId ?? createLocalSyncId('device');
    this.userId = options.userId ?? '';
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.onSessionChange = options.onSessionChange;

    this.unsubscribers.push(
      this.transport.onMessage((peerId, text) => {
        this.enqueue(() => this.handleIncomingText(peerId, text));
      })
    );
    this.unsubscribers.push(
      this.transport.onPeerDisconnected((peerId) => {
        this.enqueue(async () => {
          if (this.active && this.active.peerId === peerId) {
            await this.failSession(
              this.active,
              'The other device disconnected during sync',
              false
            );
          }
        });
      })
    );
  }

  setUserId(userId: string): void {
    this.userId = userId;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.cancelSync();
    for (const unsubscribe of this.unsubscribers) {
      try {
        unsubscribe();
      } catch {
        // ignore unsubscribe errors
      }
    }
    this.unsubscribers = [];
  }

  getCurrentSession(): SyncSession | null {
    return this.currentSession;
  }

  getSyncStatus(): {
    isActive: boolean;
    session?: SyncSession;
    pendingOperations: number;
  } {
    return {
      isActive: this.active !== null,
      session: this.currentSession ?? undefined,
      pendingOperations: 0,
    };
  }

  async getPendingOperations(): Promise<any[]> {
    try {
      return await this.db.findDocuments<any>({
        type: 'sync_operation',
        status: 'pending',
      });
    } catch {
      return [];
    }
  }

  async syncWithPeer(peerId: string): Promise<SyncResult> {
    if (this.active) {
      throw new Error('Sync session already in progress');
    }
    if (!peerId) {
      throw new Error('No peer specified');
    }

    const snapshot = await this.collectLocalSnapshot();
    const sessionId = createLocalSyncId('session');
    const session: SyncSession = {
      id: sessionId,
      deviceId: this.deviceId,
      peerId,
      status: 'hash_exchange',
      startTime: new Date(),
      role: 'initiator',
      sentCount: 0,
      receivedCount: 0,
    };

    const state = this.createActiveState(sessionId, peerId, 'initiator', session, snapshot);
    const resultPromise = new Promise<SyncResult>((resolve, reject) => {
      state.resolve = resolve;
      state.reject = reject;
    });

    this.active = state;
    this.currentSession = state.session;
    this.armTimer(state);
    this.notifySession(state);

    try {
      await this.sendWire(state, 'sync_request', {
        hashes: snapshot.entries,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to start sync';
      await this.failSession(state, message, false);
    }

    return resultPromise;
  }

  cancelSync(): void {
    if (this.active) {
      const state = this.active;
      void this.failSession(state, 'Sync cancelled', false);
    }
    this.currentSession = null;
  }

  private createActiveState(
    id: string,
    peerId: string,
    role: 'initiator' | 'responder',
    session: SyncSession,
    snapshot: LocalSnapshot
  ): ActiveSync {
    return {
      id,
      peerId,
      role,
      session,
      snapshot,
      peerHashes: new Map(),
      peerHashesReceived: false,
      requestedFromPeer: new Map(),
      requestedHashes: new Set(),
      receivedIds: new Set(),
      receivedHashes: new Set(),
      sentIds: [],
      sentHashes: new Set(),
      peerRequestHandled: false,
      sentDataComplete: false,
      peerDataCompleteReceived: false,
      completeSent: false,
      completeRequested: false,
      finalizing: false,
      completed: false,
      resolve: null,
      reject: null,
      timer: null,
      timeoutMs: this.timeoutMs,
    };
  }

  private async collectLocalSnapshot(): Promise<LocalSnapshot> {
    const docsById = new Map<string, BaseDocument>();

    for (const { prefix, type } of SHAREABLE_PREFIXES) {
      let startAfterId: string | null = null;
      for (;;) {
        const page: {
          docs: BaseDocument[];
          lastId: string | null;
          hasMore: boolean;
        } = await this.db.getAllDocsPage<BaseDocument>({
          prefix,
          limit: 200,
          startAfterId,
        });
        for (const doc of page.docs) {
          if (doc && doc.type === type) {
            docsById.set(doc._id, doc);
          }
        }
        if (!page.hasMore || !page.lastId) break;
        startAfterId = page.lastId;
      }
    }

    const docsByHash = new Map<string, BaseDocument>();
    const hashById = new Map<string, string>();
    const hashes = new Set<string>();
    const entries: HashEntry[] = [];

    const computed = await Promise.all(
      Array.from(docsById.values()).map(async (doc) => ({
        doc,
        hash: await computeDocumentSyncHash(doc),
      }))
    );

    for (const { doc, hash } of computed) {
      hashById.set(doc._id, hash);
      if (!hashes.has(hash)) {
        hashes.add(hash);
        docsByHash.set(hash, doc);
        entries.push({ id: doc._id, hash, type: doc.type });
      }
    }

    return { docsById, docsByHash, hashById, entries, hashes };
  }

  private enqueue(task: () => Promise<void>): void {
    this.messageQueue = this.messageQueue
      .then(task)
      .catch((error) => {
        console.error('Sync message handling failed:', error);
      });
  }

  private notifySession(state: ActiveSync): void {
    this.onSessionChange?.({ ...state.session });
  }

  private armTimer(state: ActiveSync): void {
    if (state.timer) {
      clearTimeout(state.timer);
    }
    state.timer = setTimeout(() => {
      if (this.active === state) {
        void this.failSession(
          state,
          'Sync timed out waiting for the other device',
          true
        );
      }
    }, state.timeoutMs);
  }

  private clearTimer(state: ActiveSync): void {
    if (state.timer) {
      clearTimeout(state.timer);
      state.timer = null;
    }
  }

  private async sendWire(
    state: ActiveSync,
    type: SyncMessageType,
    payload: Partial<SyncWireMessage> = {}
  ): Promise<void> {
    const message: SyncWireMessage = {
      type,
      sessionId: state.id,
      deviceId: this.deviceId,
      userId: this.userId,
      timestamp: Date.now(),
      ...payload,
    };
    this.armTimer(state);
    await this.transport.send(state.peerId, JSON.stringify(message));
  }

  private async sendStandaloneError(
    peerId: string,
    sessionId: string,
    error: string
  ): Promise<void> {
    const message: SyncWireMessage = {
      type: 'sync_error',
      sessionId,
      deviceId: this.deviceId,
      userId: this.userId,
      timestamp: Date.now(),
      error,
    };
    await this.transport.send(peerId, JSON.stringify(message));
  }

  private async handleIncomingText(peerId: string, text: string): Promise<void> {
    if (this.disposed) return;

    let message: SyncWireMessage;
    try {
      message = JSON.parse(text);
    } catch {
      return;
    }
    if (
      !message ||
      typeof message !== 'object' ||
      typeof message.type !== 'string' ||
      typeof message.sessionId !== 'string'
    ) {
      return;
    }
    if (message.deviceId === this.deviceId) {
      return;
    }

    if (message.type === 'sync_request') {
      if (this.active) {
        try {
          await this.sendStandaloneError(
            peerId,
            message.sessionId,
            'The other device is busy syncing with another device'
          );
        } catch {
          // ignore busy rejection send failures
        }
        return;
      }
      await this.handleSyncRequest(peerId, message);
      return;
    }

    const state = this.active;
    if (!state) {
      return;
    }
    if (state.peerId !== peerId || state.id !== message.sessionId) {
      return;
    }

    this.armTimer(state);

    try {
      switch (message.type) {
        case 'sync_hash_exchange':
          await this.handleHashExchange(state, message);
          break;
        case 'sync_data_request':
          await this.handleDataRequest(state, message);
          break;
        case 'sync_data':
          await this.handleIncomingData(state, message);
          break;
        case 'sync_data_complete':
          await this.handleDataComplete(state);
          break;
        case 'sync_complete':
          await this.handleSyncComplete(state);
          break;
        case 'sync_complete_ack':
          await this.handleSyncCompleteAck(state);
          break;
        case 'sync_error':
          await this.failSession(
            state,
            message.error || 'The other device reported a sync error',
            false
          );
          break;
        default:
          break;
      }
    } catch (error) {
      const messageText =
        error instanceof Error ? error.message : 'Unexpected sync error';
      await this.failSession(state, messageText, true);
    }
  }

  private async handleSyncRequest(
    peerId: string,
    message: SyncWireMessage
  ): Promise<void> {
    if (this.disposed) return;
    const snapshot = await this.collectLocalSnapshot();
    const session: SyncSession = {
      id: message.sessionId,
      deviceId: this.deviceId,
      peerId,
      status: 'hash_exchange',
      startTime: new Date(),
      role: 'responder',
      sentCount: 0,
      receivedCount: 0,
    };
    const state = this.createActiveState(
      message.sessionId,
      peerId,
      'responder',
      session,
      snapshot
    );

    state.peerHashes = this.toHashMap(message.hashes ?? []);
    state.peerHashesReceived = true;
    this.active = state;
    this.currentSession = state.session;
    this.armTimer(state);
    this.notifySession(state);

    try {
      const neededFromPeer = this.findNeededEntries(state, message.hashes ?? []);
      state.requestedFromPeer = new Map(
        neededFromPeer.map((entry) => [entry.id, entry])
      );
      state.requestedHashes = new Set(neededFromPeer.map((entry) => entry.hash));

      await this.sendWire(state, 'sync_hash_exchange', {
        hashes: snapshot.entries,
      });
      await this.sendWire(state, 'sync_data_request', {
        requestedIds: neededFromPeer,
      });

      if (state.session.status === 'hash_exchange') {
        state.session.status = 'transferring';
        this.notifySession(state);
      }
    } catch (error) {
      const text = error instanceof Error ? error.message : 'Failed to start sync';
      await this.failSession(state, text, true);
    }
  }

  private async handleHashExchange(
    state: ActiveSync,
    message: SyncWireMessage
  ): Promise<void> {
    if (state.role !== 'initiator' || state.peerHashesReceived) {
      return;
    }
    const peerEntries = message.hashes ?? [];
    state.peerHashes = this.toHashMap(peerEntries);
    state.peerHashesReceived = true;

    const neededFromPeer = this.findNeededEntries(state, peerEntries);
    state.requestedFromPeer = new Map(
      neededFromPeer.map((entry) => [entry.id, entry])
    );
    state.requestedHashes = new Set(neededFromPeer.map((entry) => entry.hash));

    state.session.status = 'transferring';
    this.notifySession(state);

    await this.sendWire(state, 'sync_data_request', {
      requestedIds: neededFromPeer,
    });
  }

  private findNeededEntries(
    state: ActiveSync,
    peerEntries: HashEntry[]
  ): HashEntry[] {
    const needed: HashEntry[] = [];
    const seen = new Set<string>();
    for (const entry of peerEntries) {
      if (!entry || typeof entry.id !== 'string' || typeof entry.hash !== 'string') {
        continue;
      }
      if (state.snapshot.hashes.has(entry.hash)) continue;
      if (seen.has(entry.hash)) continue;
      seen.add(entry.hash);
      needed.push({ id: entry.id, hash: entry.hash, type: entry.type });
    }
    return needed;
  }

  private toHashMap(entries: HashEntry[]): Map<string, HashEntry> {
    const map = new Map<string, HashEntry>();
    for (const entry of entries) {
      if (!entry || typeof entry.hash !== 'string' || typeof entry.id !== 'string') {
        continue;
      }
      if (!map.has(entry.hash)) {
        map.set(entry.hash, entry);
      }
    }
    return map;
  }

  private async handleDataRequest(
    state: ActiveSync,
    message: SyncWireMessage
  ): Promise<void> {
    if (state.peerRequestHandled) {
      return;
    }
    state.peerRequestHandled = true;

    const requested = (message.requestedIds ?? []).filter(
      (entry) => entry && typeof entry.id === 'string'
    );
    const documents: BaseDocument[] = [];
    const sentIds: string[] = [];

    for (const entry of requested) {
      const doc =
        state.snapshot.docsById.get(entry.id) ??
        state.snapshot.docsByHash.get(entry.hash);
      if (!doc) {
        throw new Error(`Requested document is not available: ${entry.id}`);
      }
      documents.push(doc);
      sentIds.push(entry.id);
      const hash =
        state.snapshot.hashById.get(doc._id) ?? entry.hash;
      state.sentHashes.add(hash);
    }

    for (let index = 0; index < documents.length; index += DOCS_PER_BATCH) {
      await this.sendWire(state, 'sync_data', {
        documents: documents.slice(index, index + DOCS_PER_BATCH),
      });
    }

    state.sentIds = sentIds;
    state.session.sentCount = sentIds.length;
    await this.sendWire(state, 'sync_data_complete', { sentIds });
    state.sentDataComplete = true;
    this.notifySession(state);

    await this.maybeAdvance(state);
  }

  private async handleIncomingData(
    state: ActiveSync,
    message: SyncWireMessage
  ): Promise<void> {
    const incoming = message.documents ?? [];
    for (const doc of incoming) {
      if (!doc || typeof doc._id !== 'string' || typeof doc.type !== 'string') {
        continue;
      }
      if (doc.type !== 'patient' && doc.type !== 'medical_record') {
        continue;
      }

      const hash = await computeDocumentSyncHash(doc);
      const wasRequested =
        state.requestedFromPeer.has(doc._id) ||
        state.requestedHashes.has(hash);
      if (!wasRequested) {
        continue;
      }

      await this.storeIncomingDocument(state, doc, hash);
      state.receivedIds.add(doc._id);
      state.receivedHashes.add(hash);
      state.session.receivedCount = state.receivedHashes.size;
    }
    this.notifySession(state);
  }

  private async storeIncomingDocument(
    state: ActiveSync,
    doc: BaseDocument,
    hash: string
  ): Promise<void> {
    const existingByHash = state.snapshot.docsByHash.get(hash);
    const existingById = await this.db.getDocument<BaseDocument>(doc._id);
    const existing =
      existingById ??
      (existingByHash
        ? await this.db.getDocument<BaseDocument>(existingByHash._id)
        : null);

    if (existing) {
      if (doc.type === 'medical_record') {
        const record = existing as unknown as MedicalRecordDocument;
        if (record.syncStatus !== 'synced') {
          await this.db.updateDocument(existing._id, {
            syncStatus: 'synced',
          } as any);
        }
      } else if (doc.type === 'patient') {
        await this.db.putDocument({
          ...(doc as any),
          _id: existing._id,
        } as BaseDocument);
      }
      return;
    }

    const clean: any = { ...(doc as any) };
    delete clean._rev;
    if (clean.type === 'medical_record') {
      clean.syncStatus = 'synced';
    }
    await this.db.putDocument(clean as BaseDocument);
    state.snapshot.docsById.set(clean._id, clean as BaseDocument);
    state.snapshot.docsByHash.set(hash, clean as BaseDocument);
    state.snapshot.hashes.add(hash);
  }

  private async handleDataComplete(state: ActiveSync): Promise<void> {
    if (state.peerDataCompleteReceived) {
      return;
    }
    state.peerDataCompleteReceived = true;

    const missing = Array.from(state.requestedFromPeer.values()).filter(
      (entry) =>
        !state.receivedIds.has(entry.id) &&
        !state.receivedHashes.has(entry.hash)
    );
    if (missing.length > 0) {
      await this.failSession(
        state,
        `Incomplete sync: ${missing.length} document(s) were not received`,
        true
      );
      return;
    }

    await this.maybeAdvance(state);
  }

  private async maybeAdvance(state: ActiveSync): Promise<void> {
    if (
      this.active !== state ||
      state.finalizing ||
      state.completed ||
      !state.sentDataComplete ||
      !state.peerDataCompleteReceived
    ) {
      return;
    }

    if (state.role === 'initiator') {
      if (!state.completeSent) {
        state.completeSent = true;
        await this.sendWire(state, 'sync_complete');
      }
      return;
    }

    if (state.completeRequested) {
      await this.completeResponder(state);
    }
  }

  private async handleSyncComplete(state: ActiveSync): Promise<void> {
    if (state.role !== 'responder') {
      return;
    }
    state.completeRequested = true;
    await this.maybeAdvance(state);
  }

  private async handleSyncCompleteAck(state: ActiveSync): Promise<void> {
    if (state.role !== 'initiator' || !state.completeSent || state.completed) {
      return;
    }
    await this.finalizeState(state);
    state.completed = true;
    this.finishState(state);
    const resolve = state.resolve;
    state.resolve = null;
    state.reject = null;
    resolve?.({
      sessionId: state.id,
      peerId: state.peerId,
      sentCount: state.sentIds.length,
      receivedCount: state.receivedHashes.size,
    });
  }

  private async completeResponder(state: ActiveSync): Promise<void> {
    if (state.finalizing || state.completed) {
      return;
    }
    state.finalizing = true;
    try {
      await this.finalizeState(state);
      await this.sendWire(state, 'sync_complete_ack');
      state.completed = true;
      this.finishState(state);
    } catch (error) {
      state.finalizing = false;
      const message =
        error instanceof Error ? error.message : 'Failed to complete sync';
      await this.failSession(state, message, true);
    }
  }

  private async finalizeState(state: ActiveSync): Promise<void> {
    for (const [id, doc] of Array.from(state.snapshot.docsById.entries())) {
      if (doc.type !== 'medical_record') continue;
      const hash = state.snapshot.hashById.get(id) ?? '';
      const peerHasIt = state.peerHashes.has(hash);
      const sentIt = state.sentHashes.has(hash) || state.sentIds.includes(id);
      const receivedIt = state.receivedHashes.has(hash);
      if (!peerHasIt && !sentIt && !receivedIt) continue;

      const current = await this.db.getDocument<MedicalRecordDocument>(id);
      if (!current) continue;
      if (current.syncStatus !== 'synced') {
        await this.db.updateDocument(id, { syncStatus: 'synced' } as any);
      }
    }

    state.session.sentCount = state.sentIds.length;
    state.session.receivedCount = state.receivedHashes.size;

    const syncedRecords = Array.from(
      new Set([...state.sentIds, ...Array.from(state.receivedIds)])
    );

    await this.db.createDocument<SyncMetadataDocument>({
      type: 'sync_metadata',
      syncSessionId: state.id,
      syncedRecords,
      targetDeviceId: state.peerId,
      syncStatus: 'completed',
      syncTimestamp: new Date(),
      createdBy: this.deviceId,
    } as any);
  }

  private finishState(state: ActiveSync): void {
    this.clearTimer(state);
    state.session.status = 'completed';
    if (this.active === state) {
      this.active = null;
    }
    this.notifySession(state);
  }

  private async failSession(
    state: ActiveSync,
    message: string,
    notifyPeer: boolean
  ): Promise<void> {
    if (state.completed) {
      return;
    }
    this.clearTimer(state);
    state.session.status = 'failed';
    state.session.error = message;
    if (this.active === state) {
      this.active = null;
    }
    this.notifySession(state);

    const reject = state.reject;
    state.resolve = null;
    state.reject = null;

    if (notifyPeer) {
      try {
        await this.sendStandaloneError(state.peerId, state.id, message);
      } catch {
        // peer may already be gone
      }
    }

    if (reject) {
      reject(new Error(message));
    }
  }
}
