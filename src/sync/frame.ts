/**
 * Splits a text message into small frames and reassembles them on the other
 * side. Google Nearby Connections limits a single byte payload to 32 KB, and
 * JSON sync documents can exceed that, so NearbyTransport frames every message
 * regardless of size.
 */

export const FRAME_MARKER = '__medmesh_frame__';
export const DEFAULT_FRAME_CHUNK_CHARS = 6000;
export const MAX_FRAMES_PER_MESSAGE = 10000;

interface Frame {
  [FRAME_MARKER]: 1;
  id: string;
  index: number;
  total: number;
  data: string;
}

let frameCounter = 0;

function createFrameId(): string {
  frameCounter = (frameCounter + 1) % Number.MAX_SAFE_INTEGER;
  return `${Date.now().toString(36)}-${frameCounter.toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}

/**
 * Splits `text` into JSON frames. The resulting serialized frames are each
 * bounded by `chunkChars` characters of payload (overhead is tiny).
 */
export function encodeFrames(text: string, chunkChars = DEFAULT_FRAME_CHUNK_CHARS): string[] {
  const size = Math.max(1, Math.floor(chunkChars));
  const id = createFrameId();
  const total = Math.ceil(text.length / size);
  if (total > MAX_FRAMES_PER_MESSAGE) {
    throw new Error(`Message is too large to frame (${total} frames)`);
  }
  if (text.length === 0) {
    const frame: Frame = { [FRAME_MARKER]: 1, id, index: 0, total: 1, data: '' };
    return [JSON.stringify(frame)];
  }

  const frames: string[] = [];
  for (let index = 0; index < total; index += 1) {
    const frame: Frame = {
      [FRAME_MARKER]: 1,
      id,
      index,
      total,
      data: text.slice(index * size, (index + 1) * size),
    };
    frames.push(JSON.stringify(frame));
  }
  return frames;
}

interface PendingMessage {
  total: number;
  parts: (string | undefined)[];
  received: number;
}

export type DecodeFrameResult =
  | { kind: 'incomplete' }
  | { kind: 'invalid' }
  | { kind: 'message'; text: string };

/**
 * Reassembles frames per peer + frame id. Out-of-order frames and duplicate
 * deliveries are tolerated. `clearPeer` drops partial messages on disconnect.
 */
export class FrameReassembler {
  private pending = new Map<string, PendingMessage>();

  push(peerId: string, rawFrame: string): DecodeFrameResult {
    let parsed: any;
    try {
      parsed = JSON.parse(rawFrame);
    } catch {
      return { kind: 'invalid' };
    }

    if (
      !parsed ||
      typeof parsed !== 'object' ||
      parsed[FRAME_MARKER] !== 1 ||
      typeof parsed.id !== 'string' ||
      typeof parsed.index !== 'number' ||
      typeof parsed.total !== 'number' ||
      typeof parsed.data !== 'string'
    ) {
      return { kind: 'invalid' };
    }

    const { id, index, total, data } = parsed as Frame;
    if (
      !Number.isInteger(index) ||
      !Number.isInteger(total) ||
      total < 1 ||
      total > MAX_FRAMES_PER_MESSAGE ||
      index < 0 ||
      index >= total
    ) {
      return { kind: 'invalid' };
    }

    if (total === 1) {
      return { kind: 'message', text: data };
    }

    const key = `${peerId}:${id}`;
    let pending = this.pending.get(key);
    if (!pending) {
      pending = { total, parts: new Array(total), received: 0 };
      this.pending.set(key, pending);
    }
    if (pending.total !== total) {
      this.pending.delete(key);
      return { kind: 'invalid' };
    }

    if (pending.parts[index] === undefined) {
      pending.parts[index] = data;
      pending.received += 1;
    }

    if (pending.received === pending.total) {
      this.pending.delete(key);
      return { kind: 'message', text: pending.parts.join('') };
    }

    return { kind: 'incomplete' };
  }

  clearPeer(peerId: string): void {
    const prefix = `${peerId}:`;
    for (const key of Array.from(this.pending.keys())) {
      if (key.startsWith(prefix)) {
        this.pending.delete(key);
      }
    }
  }

  clear(): void {
    this.pending.clear();
  }
}
