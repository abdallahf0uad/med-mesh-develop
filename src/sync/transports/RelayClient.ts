import type { SyncPeer, SyncTransport } from '../types';

export interface RelayClientOptions {
  url: string;
  deviceId: string;
  name: string;
  reconnectMs?: number;
  onPeersChanged?: (peers: SyncPeer[]) => void;
  onActivePeerChanged?: (peer: SyncPeer | null) => void;
  onStatusChange?: (status: 'connecting' | 'connected' | 'disconnected') => void;
}

interface RelayServerMessage {
  type: 'welcome' | 'peers' | 'message';
  peerId?: string;
  peers?: SyncPeer[];
  from?: string;
  payload?: string;
}

/**
 * WebSocket client for the local development relay (`scripts/sync-relay-server.js`).
 * It provides peer discovery, selection and the SyncTransport data channel so
 * a physical phone and an emulator can exercise the exact same SyncEngine
 * protocol as the Nearby transport, without Bluetooth.
 */
export class RelayClient implements SyncTransport {
  private options: RelayClientOptions;
  private socket: WebSocket | null = null;
  private closedByUser = false;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private ownPeerId: string | null = null;
  private peers: SyncPeer[] = [];
  private activePeer: SyncPeer | null = null;
  private messageHandlers = new Set<(peerId: string, text: string) => void>();
  private disconnectHandlers = new Set<(peerId: string) => void>();

  constructor(options: RelayClientOptions) {
    this.options = options;
  }

  connect(): void {
    if (typeof WebSocket === 'undefined') {
      this.options.onStatusChange?.('disconnected');
      return;
    }
    this.closedByUser = false;
    this.openSocket();
  }

  private openSocket(): void {
    if (this.socket && this.socket.readyState <= 1) return;

    const separator = this.options.url.includes('?') ? '&' : '?';
    const url = `${this.options.url}${separator}deviceId=${encodeURIComponent(
      this.options.deviceId
    )}&name=${encodeURIComponent(this.options.name)}`;

    this.options.onStatusChange?.('connecting');
    let socket: WebSocket;
    try {
      socket = new WebSocket(url);
    } catch (error) {
      console.warn('Relay connection failed to start:', error);
      this.scheduleReconnect();
      return;
    }
    this.socket = socket;

    socket.onopen = () => {
      if (this.socket !== socket) return;
      this.options.onStatusChange?.('connected');
    };

    socket.onmessage = (event: { data: any }) => {
      if (this.socket !== socket) return;
      this.handleServerData(event.data);
    };

    socket.onerror = (event: any) => {
      console.warn('Relay socket error:', event?.message ?? event);
    };

    socket.onclose = () => {
      if (this.socket !== socket) return;
      this.socket = null;
      this.handleRelayLost();
      if (!this.closedByUser) {
        this.scheduleReconnect();
      }
    };
  }

  private scheduleReconnect(): void {
    if (this.closedByUser || this.reconnectTimer) return;
    const delay = this.options.reconnectMs ?? 2000;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (!this.closedByUser) {
        this.openSocket();
      }
    }, delay);
  }

  private handleRelayLost(): void {
    this.options.onStatusChange?.('disconnected');
    const previousPeers = this.peers;
    this.peers = [];
    this.options.onPeersChanged?.([]);
    for (const peer of previousPeers) {
      this.emitPeerDisconnected(peer.peerId);
    }
    if (this.activePeer) {
      this.activePeer = null;
      this.options.onActivePeerChanged?.(null);
    }
  }

  private handleServerData(raw: any): void {
    if (typeof raw !== 'string') return;
    let message: RelayServerMessage;
    try {
      message = JSON.parse(raw);
    } catch {
      return;
    }

    switch (message.type) {
      case 'welcome':
        if (typeof message.peerId === 'string') {
          this.ownPeerId = message.peerId;
          this.filterSelfFromPeers();
        }
        break;
      case 'peers': {
        const next = Array.isArray(message.peers) ? message.peers : [];
        this.peers = next.filter((peer) => peer && peer.peerId !== this.ownPeerId);
        this.options.onPeersChanged?.([...this.peers]);
        if (this.activePeer) {
          const stillThere = this.peers.find((peer) => peer.peerId === this.activePeer?.peerId);
          if (!stillThere) {
            const lostPeerId = this.activePeer.peerId;
            this.activePeer = null;
            this.options.onActivePeerChanged?.(null);
            this.emitPeerDisconnected(lostPeerId);
          }
        }
        break;
      }
      case 'message':
        if (typeof message.from === 'string' && typeof message.payload === 'string') {
          for (const handler of Array.from(this.messageHandlers)) {
            handler(message.from, message.payload);
          }
        }
        break;
      default:
        break;
    }
  }

  private filterSelfFromPeers(): void {
    if (!this.ownPeerId) return;
    const filtered = this.peers.filter((peer) => peer.peerId !== this.ownPeerId);
    if (filtered.length !== this.peers.length) {
      this.peers = filtered;
      this.options.onPeersChanged?.([...this.peers]);
    }
  }

  async send(peerId: string, text: string): Promise<void> {
    if (!this.socket || this.socket.readyState !== 1) {
      throw new Error('Relay connection is not open');
    }
    this.socket.send(JSON.stringify({ type: 'message', to: peerId, payload: text }));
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

  connectToPeer(peerId: string): void {
    const peer = this.peers.find((candidate) => candidate.peerId === peerId);
    if (!peer) {
      throw new Error('This device is no longer available.');
    }
    this.activePeer = peer;
    this.options.onActivePeerChanged?.(peer);
  }

  disconnectPeer(): void {
    if (!this.activePeer) return;
    this.activePeer = null;
    this.options.onActivePeerChanged?.(null);
  }

  getPeers(): SyncPeer[] {
    return [...this.peers];
  }

  close(): void {
    this.closedByUser = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    const socket = this.socket;
    this.socket = null;
    if (socket) {
      try {
        socket.close();
      } catch {
        // ignore close errors
      }
    }
    this.handleRelayLost();
    this.messageHandlers.clear();
    this.disconnectHandlers.clear();
  }

  private emitPeerDisconnected(peerId: string): void {
    for (const handler of Array.from(this.disconnectHandlers)) {
      handler(peerId);
    }
  }
}
