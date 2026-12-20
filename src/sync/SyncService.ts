import { DatabaseService } from '../database/services/PouchDatabaseService';
import { createLocalSyncId } from './config';
import { SyncEngine } from './SyncEngine';
import type {
  SyncSession,
  SyncTransport,
} from './types';

/**
 * Application-level facade around SyncEngine. The UI-facing singleton stays
 * the same for every screen, while the data transport is swapped by the
 * connection manager (Nearby on hardware, Relay for local device+emulator
 * testing, InMemory in tests).
 */
export class SyncService {
  private static instance: SyncService;
  private db: DatabaseService;
  private engine: SyncEngine | null = null;
  private transport: SyncTransport | null = null;
  private userId = '';
  private deviceId = createLocalSyncId('device');
  private initialized = false;
  private sessionListeners = new Set<(session: SyncSession) => void>();

  private constructor() {
    this.db = DatabaseService.getInstance();
  }

  static getInstance(): SyncService {
    if (!SyncService.instance) {
      SyncService.instance = new SyncService();
    }
    return SyncService.instance;
  }

  getDeviceId(): string {
    return this.deviceId;
  }

  isInitialized(): boolean {
    return this.initialized;
  }

  async initialize(userId: string): Promise<void> {
    this.userId = userId;
    await this.db.initialize();
    this.initialized = true;
    if (this.engine) {
      this.engine.setUserId(userId);
    } else {
      this.createEngine();
    }
    console.log('SyncService initialized for device:', this.deviceId);
  }

  setTransport(transport: SyncTransport | null): void {
    if (this.transport === transport) return;
    this.transport = transport;
    if (this.engine) {
      this.engine.dispose();
      this.engine = null;
    }
    this.createEngine();
  }

  private createEngine(): void {
    if (!this.transport) return;
    this.engine = new SyncEngine({
      db: this.db,
      transport: this.transport,
      deviceId: this.deviceId,
      userId: this.userId,
      onSessionChange: (session) => {
        for (const listener of Array.from(this.sessionListeners)) {
          try {
            listener(session);
          } catch (error) {
            console.warn('Sync session listener failed:', error);
          }
        }
      },
    });
  }

  onSessionChange(listener: (session: SyncSession) => void): () => void {
    this.sessionListeners.add(listener);
    return () => {
      this.sessionListeners.delete(listener);
    };
  }

  async syncWithPeer(peerId: string): Promise<void> {
    if (!this.engine) {
      throw new Error(
        'Sync is not available: no connection transport is active on this device.'
      );
    }
    await this.engine.syncWithPeer(peerId);
  }

  cancelSync(): void {
    this.engine?.cancelSync();
  }

  getCurrentSession(): SyncSession | null {
    return this.engine?.getCurrentSession() ?? null;
  }

  getSyncStatus(): {
    isActive: boolean;
    session?: SyncSession;
    pendingOperations: number;
  } {
    return (
      this.engine?.getSyncStatus() ?? {
        isActive: false,
        session: undefined,
        pendingOperations: 0,
      }
    );
  }

  async getPendingOperations(): Promise<any[]> {
    if (!this.engine) return [];
    return this.engine.getPendingOperations();
  }
}
