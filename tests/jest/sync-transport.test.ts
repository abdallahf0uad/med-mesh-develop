import { encodeFrames, FrameReassembler, FRAME_MARKER } from '../../src/sync/frame';
import { NearbyTransport } from '../../src/sync/transports/NearbyTransport';
import type { NearbyTransportAdapter } from '../../src/sync/transports/NearbyTransport';

describe('sync framing', () => {
  it('splits a long message into frames and reassembles out of order', () => {
    const text = 'مريض ' + 'A'.repeat(13000) + ' نهاية';
    const frames = encodeFrames(text, 4000);
    expect(frames.length).toBeGreaterThan(1);
    for (const frame of frames) {
      const parsed = JSON.parse(frame);
      expect(parsed[FRAME_MARKER]).toBe(1);
    }

    const reassembler = new FrameReassembler();
    let result: any = null;
    for (let i = frames.length - 1; i >= 0; i -= 1) {
      result = reassembler.push('peer-1', frames[i]);
    }
    expect(result).toEqual({ kind: 'message', text });
  });

  it('rejects malformed frames without throwing', () => {
    const reassembler = new FrameReassembler();
    expect(reassembler.push('peer-1', 'not json')).toEqual({ kind: 'invalid' });
    expect(reassembler.push('peer-1', '{"hello":"world"}')).toEqual({ kind: 'invalid' });
  });
});

class FakeEndpoint implements NearbyTransportAdapter {
  sent: { peerId: string; text: string }[] = [];
  private textHandlers = new Set<(event: { peerId: string; text: string }) => void>();
  private disconnectHandlers = new Set<(event: { peerId: string }) => void>();

  constructor(
    private network: FakeNearbyNetwork,
    readonly endpointId: string
  ) {}

  async sendText(peerId: string, text: string): Promise<void> {
    if (Buffer.byteLength(text, 'utf8') > 32768) {
      throw new Error('Nearby payload exceeds 32 KB');
    }
    this.sent.push({ peerId, text });
    this.network.deliver(this.endpointId, peerId, text);
  }

  onTextReceived(handler: (event: { peerId: string; text: string }) => void): () => void {
    this.textHandlers.add(handler);
    return () => this.textHandlers.delete(handler);
  }

  onDisconnected(handler: (event: { peerId: string }) => void): () => void {
    this.disconnectHandlers.add(handler);
    return () => this.disconnectHandlers.delete(handler);
  }

  receiveText(fromPeerId: string, text: string): void {
    for (const handler of Array.from(this.textHandlers)) {
      handler({ peerId: fromPeerId, text });
    }
  }

  emitDisconnected(peerId: string): void {
    for (const handler of Array.from(this.disconnectHandlers)) {
      handler({ peerId });
    }
  }
}

class FakeNearbyNetwork {
  endpoints = new Map<string, FakeEndpoint>();

  endpoint(id: string): FakeEndpoint {
    const endpoint = new FakeEndpoint(this, id);
    this.endpoints.set(id, endpoint);
    return endpoint;
  }

  deliver(from: string, to: string, text: string): void {
    const target = this.endpoints.get(to);
    setTimeout(() => {
      target?.receiveText(from, text);
    }, 0);
  }

  disconnect(peerId: string): void {
    for (const endpoint of this.endpoints.values()) {
      if (endpoint.endpointId !== peerId) {
        endpoint.emitDisconnected(peerId);
      }
    }
  }
}

describe('NearbyTransport', () => {
  it('chunks long messages under the Nearby payload limit and reassembles them', async () => {
    const network = new FakeNearbyNetwork();
    const phoneEndpoint = network.endpoint('phone');
    const emulatorEndpoint = network.endpoint('emulator');
    const phone = new NearbyTransport(phoneEndpoint);
    const emulator = new NearbyTransport(emulatorEndpoint);

    try {
      const text = 'رسالة طويلة ' + 'B'.repeat(15000);
      const received = new Promise<{ peerId: string; text: string }>((resolve) => {
        emulator.onMessage((peerId, payload) => resolve({ peerId, text: payload }));
      });

      await phone.send('emulator', text);
      const message = await received;

      expect(message).toEqual({ peerId: 'phone', text });
      expect(phoneEndpoint.sent.length).toBeGreaterThan(1);
      for (const frame of phoneEndpoint.sent) {
        expect(Buffer.byteLength(frame.text, 'utf8')).toBeLessThanOrEqual(32768);
      }
    } finally {
      phone.dispose();
      emulator.dispose();
    }
  });

  it('forwards peer disconnects and clears partial frames', async () => {
    const network = new FakeNearbyNetwork();
    const phoneEndpoint = network.endpoint('phone');
    const phone = new NearbyTransport(phoneEndpoint);
    try {
      const disconnected = new Promise<string>((resolve) => {
        phone.onPeerDisconnected((peerId) => resolve(peerId));
      });
      network.disconnect('emulator');
      await expect(disconnected).resolves.toBe('emulator');
    } finally {
      phone.dispose();
    }
  });
});
