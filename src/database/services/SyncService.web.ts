// Custom Sync Service for MedMesh PouchDB implementation
import { DatabaseService } from './PouchDatabaseService';
import { getNearbyConnections } from '../../utils/webNearbyStub';
import {
  BaseDocument,
  SyncOperationDocument,
  SyncMetadataDocument
} from '../types/pouchdb';

// Sync message interfaces based on database design
export interface SyncMessage {
  type: 'sync_request' | 'sync_hash_exchange' | 'sync_data_request' | 'sync_data' | 'sync_complete' | 'sync_error';
  deviceId: string;
  userId: string;
  timestamp: number;
  sessionId: string;
  data?: any;
}

export interface HashExchange {
  deviceId: string;
  documentHashes: {
    type: string;
    hash: string;
    id: string;
  }[];
  lastSyncTimestamp?: number;
}

export interface SyncPreview {
  recordsToReceive: {
    type: string;
    id: string;
    patientName?: string;
    title?: string;
  }[];
  recordsToSend: {
    type: string;
    id: string;
    patientName?: string;
    title?: string;
  }[];
  totalRecords: number;
  estimatedTransferSize: number;
}

export interface SyncSession {
  id: string;
  deviceId: string;
  peerId: string;
  status: 'connecting' | 'hash_exchange' | 'preview' | 'transferring' | 'completed' | 'failed';
  startTime: Date;
  preview?: SyncPreview;
  error?: string;
}

export class SyncService {
  private static instance: SyncService;
  private sessionCleanupTimeout: ReturnType<typeof setTimeout> | null = null;
  private pouchService: DatabaseService;
  private nearbyConnections: any;
  private currentSession: SyncSession | null = null;
  private deviceId: string;
  private userId: string;

  private constructor() {
    this.pouchService = DatabaseService.getInstance();
    this.nearbyConnections = getNearbyConnections();
    this.deviceId = this.generateDeviceId();
    this.userId = ''; // Will be set when user is authenticated
  }

  static getInstance(): SyncService {
    if (!SyncService.instance) {
      SyncService.instance = new SyncService();
    }
    return SyncService.instance;
  }

  async initialize(userId: string): Promise<void> {
    this.userId = userId;
    await this.pouchService.initialize();
    this.setupNearbyEventHandlers();
    console.log('SyncService initialized for device:', this.deviceId);
  }

  private setupNearbyEventHandlers(): void {
    this.nearbyConnections.on('messageReceived', (data: any) => {
      this.handleIncomingMessage(data);
    });

    this.nearbyConnections.on('peerConnected', (peer: any) => {
      console.log('Peer connected:', peer.peerId);
    });

    this.nearbyConnections.on('peerDisconnected', (peer: any) => {
      console.log('Peer disconnected:', peer.peerId);
      if (this.currentSession?.peerId === peer.peerId) {
        this.endSession('failed', 'Peer disconnected');
      }
    });
  }

  // Main sync entry point called by useSync hook
  async syncWithPeer(peerId: string): Promise<void> {
    if (this.currentSession) {
      throw new Error('Sync session already in progress');
    }

    try {
      // Initialize sync session
      this.currentSession = {
        id: this.generateSessionId(),
        deviceId: this.deviceId,
        peerId,
        status: 'connecting',
        startTime: new Date()
      };

      // Request connection to peer
      const connected = await this.nearbyConnections.requestConnection(peerId);
      if (!connected) {
        throw new Error('Failed to establish connection');
      }

      this.currentSession.status = 'hash_exchange';

      // Start hash exchange
      await this.performHashExchange();

      // Generate and show preview
      this.currentSession.preview = await this.generateSyncPreview();
      this.currentSession.status = 'preview';

      // Auto-proceed with transfer (in real app, this would wait for user confirmation)
      await this.executeDataTransfer();

      // Complete sync
      await this.completeSync();

    } catch (error) {
      console.error('Sync failed:', error);
      this.endSession('failed', error instanceof Error ? error.message : 'Unknown error');
      throw error;
    }
  }

  private async performHashExchange(): Promise<void> {
    if (!this.currentSession) return;

    // Get local unsynced documents
    const localChanges = await this.pouchService.getUnsyncedDocuments();

    // Prepare hash exchange message
    const hashExchange: HashExchange = {
      deviceId: this.deviceId,
      documentHashes: localChanges.map(doc => ({
        type: doc.type,
        hash: doc.contentHash || '',
        id: doc._id
      })),
      lastSyncTimestamp: await this.getLastSyncTimestamp(this.currentSession.peerId)
    };

    // Send hash exchange to peer
    const message: SyncMessage = {
      type: 'sync_hash_exchange',
      deviceId: this.deviceId,
      userId: this.userId,
      timestamp: Date.now(),
      sessionId: this.currentSession.id,
      data: hashExchange
    };

    await this.sendMessage(message);
  }

  private async generateSyncPreview(): Promise<SyncPreview> {
    if (!this.currentSession) {
      throw new Error('No active sync session');
    }

    // Get peer's hash exchange data (this would come from message handling)
    const peerHashes = await this.getPeerHashes();

    // Get local documents
    const localDocs = await this.pouchService.getUnsyncedDocuments();

    // Determine what to send and receive
    const localHashesSet = new Set(localDocs.map(doc => doc.contentHash));
    const peerHashesSet = new Set(peerHashes.map((hash: any) => hash.hash));

    const recordsToSend = localDocs.filter(doc => !peerHashesSet.has(doc.contentHash || ''));
    const recordsToReceive = peerHashes.filter((peerHash: any) =>
      !localHashesSet.has(peerHash.hash)
    );

    return {
      recordsToReceive: recordsToReceive.map((hash: any) => ({
        type: hash.type,
        id: hash.id,
        title: `Record ${hash.id}`
      })),
      recordsToSend: recordsToSend.map(doc => ({
        type: doc.type,
        id: doc._id,
        patientName: this.getPatientName(doc),
        title: this.getRecordTitle(doc)
      })),
      totalRecords: recordsToSend.length + recordsToReceive.length,
      estimatedTransferSize: this.estimateTransferSize(recordsToSend.length + recordsToReceive.length)
    };
  }

  private async executeDataTransfer(): Promise<void> {
    if (!this.currentSession) return;

    this.currentSession.status = 'transferring';

    // Send requested documents to peer
    const peerRequestedIds = await this.getPeerRequestedIds();

    for (const docId of peerRequestedIds) {
      try {
        const document = await this.pouchService.getDocument(docId);

        const message: SyncMessage = {
          type: 'sync_data',
          deviceId: this.deviceId,
          userId: this.userId,
          timestamp: Date.now(),
          sessionId: this.currentSession.id,
          data: { document }
        };

        await this.sendMessage(message);
      } catch (error) {
        console.error(`Failed to send document ${docId}:`, error);
      }
    }
  }

  private async completeSync(): Promise<void> {
    if (!this.currentSession) return;

    // Create sync metadata record
    const syncMetadata: SyncMetadataDocument = {
      _id: `sync_metadata_${this.currentSession.id}`,
      type: 'sync_metadata',
      createdAt: new Date(),
      updatedAt: new Date(),
      createdBy: this.deviceId,
      syncSessionId: this.currentSession.id,
      syncedRecords: [], // Would be populated during transfer
      targetDeviceId: this.currentSession.peerId,
      syncStatus: 'completed',
      syncTimestamp: new Date()
    };

    await this.pouchService.createDocument(syncMetadata);

    // Send completion message
    const message: SyncMessage = {
      type: 'sync_complete',
      deviceId: this.deviceId,
      userId: this.userId,
      timestamp: Date.now(),
      sessionId: this.currentSession.id
    };

    await this.sendMessage(message);
    this.endSession('completed');
  }

  private async handleIncomingMessage(message: SyncMessage): Promise<void> {
    if (!this.currentSession || message.sessionId !== this.currentSession.id) {
      return; // Ignore messages not from current session
    }

    switch (message.type) {
      case 'sync_hash_exchange':
        await this.handleHashExchange(message.data);
        break;

      case 'sync_data':
        await this.handleIncomingData(message.data);
        break;

      case 'sync_complete':
        this.endSession('completed');
        break;

      case 'sync_error':
        this.endSession('failed', message.data?.error || 'Peer reported error');
        break;
    }
  }

  private async handleHashExchange(peerHashExchange: HashExchange): Promise<void> {
    // Store peer hashes for preview generation
    // In a real implementation, this would be stored in session state
    console.log('Received hash exchange from peer:', peerHashExchange.deviceId);
  }

  private async handleIncomingData(data: any): Promise<void> {
    try {
      const { document } = data;

      // Store received document in PouchDB
      await this.pouchService.createDocument(document);

      console.log('Successfully stored received document:', document._id);
    } catch (error) {
      console.error('Failed to store incoming document:', error);

      // Send error message to peer
      const errorMessage: SyncMessage = {
        type: 'sync_error',
        deviceId: this.deviceId,
        userId: this.userId,
        timestamp: Date.now(),
        sessionId: this.currentSession!.id,
        data: { error: 'Failed to store document' }
      };

      await this.sendMessage(errorMessage);
    }
  }

  private async sendMessage(message: SyncMessage): Promise<void> {
    if (!this.currentSession) return;

    try {
      await this.nearbyConnections.sendPayload(this.currentSession.peerId, message);
    } catch (error) {
      console.error('Failed to send message:', error);
      throw error;
    }
  }

  private endSession(status: 'completed' | 'failed', error?: string): void {
    if (!this.currentSession) return;

    this.currentSession.status = status;
    if (error) {
      this.currentSession.error = error;
    }

    console.log(`Sync session ${status}:`, this.currentSession.id, error || '');

    // Clean up session after a delay
    if (this.sessionCleanupTimeout) {
      clearTimeout(this.sessionCleanupTimeout);
    }
    this.sessionCleanupTimeout = setTimeout(() => {
      this.currentSession = null;
      this.sessionCleanupTimeout = null;
    }, 5000);
  }

  /**
   * Cancels the active session immediately. Used on logout so no background
   * sync handle survives the end of a session.
   */
  cancelSync(): void {
    if (this.sessionCleanupTimeout) {
      clearTimeout(this.sessionCleanupTimeout);
      this.sessionCleanupTimeout = null;
    }
    this.currentSession = null;
  }

  // Helper methods
  async getPendingOperations(): Promise<SyncOperationDocument[]> {
    const operations = await this.pouchService.findDocuments<SyncOperationDocument>({
      type: 'sync_operation',
      status: 'pending'
    });
    return operations;
  }

  private async getLastSyncTimestamp(peerId: string): Promise<number> {
    try {
      const syncHistory = await this.pouchService.findDocuments<SyncMetadataDocument>({
        type: 'sync_metadata',
        targetDeviceId: peerId,
        syncStatus: 'completed'
      });

      if (syncHistory.length > 0) {
        const lastSync = syncHistory.sort((a, b) =>
          b.syncTimestamp.getTime() - a.syncTimestamp.getTime()
        )[0];
        return lastSync.syncTimestamp.getTime();
      }
    } catch (error) {
      console.error('Failed to get last sync timestamp:', error);
    }

    return 0; // Return 0 if no previous sync found
  }

  private getPatientName(doc: BaseDocument): string {
    if (doc.type === 'medical_record') {
      const record = doc as any;
      return record.patientName || 'Unknown Patient';
    }
    return '';
  }

  private getRecordTitle(doc: BaseDocument): string {
    if (doc.type === 'medical_record') {
      const record = doc as any;
      return record.content?.title || 'Medical Record';
    }
    return `${doc.type} ${doc._id}`;
  }

  private estimateTransferSize(recordCount: number): number {
    // Rough estimate in bytes
    return recordCount * 2048; // Assume 2KB per record average
  }

  private async getPeerHashes(): Promise<any[]> {
    // This would be populated from hash exchange messages
    // For now, return empty array
    return [];
  }

  private async getPeerRequestedIds(): Promise<string[]> {
    // This would be populated from peer's data requests
    // For now, return empty array
    return [];
  }

  private generateDeviceId(): string {
    // Use Web Crypto API if available, otherwise fallback to simple implementation
    if (typeof window !== 'undefined' && window.crypto && window.crypto.randomUUID) {
      return window.crypto.randomUUID();
    }
    // Fallback implementation
    return `device_${Math.random().toString(36).substring(2, 15)}_${Date.now().toString(36)}`;
  }

  private generateSessionId(): string {
    // Use Web Crypto API if available, otherwise fallback to simple implementation
    if (typeof window !== 'undefined' && window.crypto && window.crypto.randomUUID) {
      return window.crypto.randomUUID();
    }
    // Fallback implementation
    return `session_${Math.random().toString(36).substring(2, 15)}_${Date.now().toString(36)}`;
  }

  // Public methods for useSync hook
  getCurrentSession(): SyncSession | null {
    return this.currentSession;
  }

  getSyncStatus(): {
    isActive: boolean;
    session?: SyncSession;
    pendingOperations: number;
  } {
    return {
      isActive: this.currentSession !== null,
      session: this.currentSession || undefined,
      pendingOperations: 0 // Would be calculated from pending sync operations
    };
  }
}