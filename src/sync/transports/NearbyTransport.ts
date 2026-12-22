import { encodeFrames, FrameReassembler } from '../frame';
import type { SyncTransport } from '../types';

export interface NearbyTransportAdapter {
  sendText(peerId: string, text: string): Promise<void>;
  onTextReceived(handler: (event: { peerId: string; text: string }) => void): () => void;
  onDisconnected(handler: (event: { peerId: string }) => void): () => void;
}

function createDefaultAdapter(): NearbyTransportAdapter {
  // Loaded lazily so web bundles never pull the native module.
  const NearbyConnections = require('expo-nearby-connections');
  return {
    sendText: (peerId: string, text: string) => NearbyConnections.sendText(peerId, text),
    onTextReceived: (handler: (event: { peerId: string; text: string }) => void) =>
      NearbyConnections.onTextReceived(handler),
    onDisconnected: (handler: (event: { peerId: string }) => void) =>
      NearbyConnections.onDisconnected(handler),
  };
}

export class NearbyTransport implements SyncTransport {
  private adapter: NearbyTransportAdapter;
  private reassembler = new FrameReassembler();
  private messageHandlers = new Set<(peerId: string, text: string) => void>();
  private disconnectHandlers = new Set<(peerId: string) => void>();
  private unsubscribers: (() => void)[] = [];
  private disposed = false;

  constructor(adapter?: NearbyTransportAdapter) {
    this.adapter = adapter ?? createDefaultAdapter();
    this.unsubscribers.push(
      this.adapter.onTextReceived(({ peerId, text }) => {
        if (this.disposed) return;
        const decoded = this.reassembler.push(peerId, text);
        if (decoded.kind === 'message') {
          for (const handler of Array.from(this.messageHandlers)) {
            handler(peerId, decoded.text);
          }
        }
      })
    );
    this.unsubscribers.push(
      this.adapter.onDisconnected(({ peerId }) => {
        if (this.disposed) return;
        this.reassembler.clearPeer(peerId);
        for (const handler of Array.from(this.disconnectHandlers)) {
          handler(peerId);
        }
      })
    );
  }

  async send(peerId: string, text: string): Promise<void> {
    const frames = encodeFrames(text);
    for (const frame of frames) {
      await this.adapter.sendText(peerId, frame);
    }
  }

  onMessage(handler: (peerId: string, text: string) => void): () => void {
    this.messageHandlers.add(handler);
    return () => {
      this.messageHandlers.delete(handler);
    };
  }

  onPeerDisconnected(handler: (peerId: string) => void): () => void {
    this.disconnectHandlers.add(handler);
    return () => {
      this.disconnectHandlers.delete(handler);
    };
  }

  dispose(): void {
    this.disposed = true;
    this.reassembler.clear();
    for (const unsubscribe of this.unsubscribers) {
      try {
        unsubscribe();
      } catch {
        // ignore listener teardown errors
      }
    }
    this.unsubscribers = [];
    this.messageHandlers.clear();
    this.disconnectHandlers.clear();
  }
}
