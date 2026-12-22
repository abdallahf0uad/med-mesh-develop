import type { SyncTransport } from '../types';

/**
 * Two linked in-memory transports for Jest. Messages are delivered
 * asynchronously, matching real transports and exercising the engine's
 * per-peer message ordering rather than relying on synchronous re-entrancy.
 */
export class InMemoryTransport implements SyncTransport {
  readonly peerId: string;
  private peer: InMemoryTransport | null = null;
  private connected = true;
  private messageHandlers = new Set<(peerId: string, text: string) => void>();
  private disconnectHandlers = new Set<(peerId: string) => void>();

  /** When true, sends resolve but are silently dropped (timeout tests). */
  dropOutgoing = false;
  /** When set, the next send rejects with this error and then clears. */
  failNextSend: Error | null = null;

  constructor(peerId: string) {
    this.peerId = peerId;
  }

  static createPair(aId: string, bId: string): [InMemoryTransport, InMemoryTransport] {
    const a = new InMemoryTransport(aId);
    const b = new InMemoryTransport(bId);
    a.peer = b;
    b.peer = a;
    return [a, b];
  }

  async send(peerId: string, text: string): Promise<void> {
    if (this.failNextSend) {
      const error = this.failNextSend;
      this.failNextSend = null;
      throw error;
    }
    if (!this.connected || !this.peer || this.peer.peerId !== peerId || !this.peer.connected) {
      throw new Error(`Transport is not connected to ${peerId}`);
    }
    if (this.dropOutgoing) {
      return;
    }

    const fromPeerId = this.peerId;
    const target = this.peer;
    setTimeout(() => {
      if (!target.connected) return;
      target.emitMessage(fromPeerId, text);
    }, 0);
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

  /** Simulates the link dropping in both directions. */
  disconnect(): void {
    if (!this.connected && !this.peer?.connected) return;
    this.connected = false;
    const other = this.peer;
    if (other) {
      other.connected = false;
      other.emitDisconnected(this.peerId);
    }
    this.emitDisconnected(other?.peerId ?? '');
  }

  private emitMessage(peerId: string, text: string): void {
    for (const handler of Array.from(this.messageHandlers)) {
      handler(peerId, text);
    }
  }

  private emitDisconnected(peerId: string): void {
    for (const handler of Array.from(this.disconnectHandlers)) {
      handler(peerId);
    }
  }
}
