import type { BaseDocument } from '../database/types/pouchdb';

export type SyncMessageType =
  | 'sync_request'
  | 'sync_hash_exchange'
  | 'sync_data_request'
  | 'sync_data'
  | 'sync_data_complete'
  | 'sync_complete'
  | 'sync_complete_ack'
  | 'sync_error';

export interface HashEntry {
  id: string;
  hash: string;
  type: string;
}

export interface SyncWireMessage {
  type: SyncMessageType;
  sessionId: string;
  deviceId: string;
  userId: string;
  timestamp: number;
  hashes?: HashEntry[];
  requestedIds?: HashEntry[];
  documents?: BaseDocument[];
  sentIds?: string[];
  error?: string;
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

export type SyncSessionStatus =
  | 'connecting'
  | 'hash_exchange'
  | 'preview'
  | 'transferring'
  | 'completed'
  | 'failed';

export interface SyncSession {
  id: string;
  deviceId: string;
  peerId: string;
  status: SyncSessionStatus;
  startTime: Date;
  role: 'initiator' | 'responder';
  preview?: SyncPreview;
  error?: string;
  sentCount?: number;
  receivedCount?: number;
}

export interface SyncResult {
  sessionId: string;
  peerId: string;
  sentCount: number;
  receivedCount: number;
}

/**
 * Data channel used by the SyncEngine. Transports only move text frames
 * between two peers; all protocol, persistence and dedupe logic lives in the
 * engine, which keeps the engine testable with an in-memory transport.
 */
export interface SyncTransport {
  send(peerId: string, text: string): Promise<void>;
  onMessage(handler: (peerId: string, text: string) => void): () => void;
  onPeerDisconnected(handler: (peerId: string) => void): () => void;
}

export interface SyncPeer {
  peerId: string;
  name: string;
}
