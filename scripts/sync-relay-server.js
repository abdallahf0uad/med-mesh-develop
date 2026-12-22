#!/usr/bin/env node
/**
 * Local WebSocket relay for MedMesh development testing.
 *
 * It lets a physical phone and an emulator (or two emulators) discover each
 * other and exchange the exact same SyncEngine messages as the Nearby
 * transport, without Bluetooth:
 *
 *   node scripts/sync-relay-server.js
 *   adb -s <phone> reverse tcp:8787 tcp:8787
 *   adb -s <emulator> reverse tcp:8787 tcp:8787
 *
 * Build the app with:
 *   EXPO_PUBLIC_SYNC_TRANSPORT=relay
 *   EXPO_PUBLIC_SYNC_RELAY_URL=ws://127.0.0.1:8787
 */

const http = require('http');
const { WebSocketServer } = require('ws');

const port = Number(process.env.RELAY_PORT || process.argv[2] || 8787);
const host = process.env.RELAY_HOST || '0.0.0.0';

const httpServer = http.createServer((req, res) => {
  if (req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, peers: peers.size }));
    return;
  }
  res.writeHead(404, { 'Content-Type': 'text/plain' });
  res.end('MedMesh sync relay');
});

const wss = new WebSocketServer({ server: httpServer });
const peers = new Map(); // peerId -> { socket, name }
let connectionCounter = 0;

function sendJson(socket, message) {
  if (socket && socket.readyState === 1) {
    socket.send(JSON.stringify(message));
  }
}

function peerList() {
  return Array.from(peers.entries()).map(([peerId, entry]) => ({
    peerId,
    name: entry.name,
  }));
}

function broadcastPeers() {
  const message = { type: 'peers', peers: peerList() };
  for (const entry of peers.values()) {
    sendJson(entry.socket, message);
  }
}

wss.on('connection', (socket, req) => {
  let url;
  try {
    url = new URL(req.url || '/', 'http://localhost');
  } catch {
    socket.close();
    return;
  }

  connectionCounter += 1;
  const requestedId = url.searchParams.get('deviceId');
  const peerId = requestedId || `peer-${connectionCounter}`;
  const name = url.searchParams.get('name') || peerId;

  const previous = peers.get(peerId);
  if (previous && previous.socket !== socket) {
    try {
      previous.socket.close(4001, 'Replaced by a newer connection');
    } catch {
      // ignore close errors
    }
  }

  peers.set(peerId, { socket, name });
  console.log(`[relay] + ${peerId} (${name})`);
  sendJson(socket, { type: 'welcome', peerId });
  broadcastPeers();

  socket.on('message', (raw) => {
    let message;
    try {
      message = JSON.parse(String(raw));
    } catch {
      return;
    }
    if (!message || message.type !== 'message') return;
    if (typeof message.to !== 'string' || typeof message.payload !== 'string') return;

    const target = peers.get(message.to);
    if (!target) {
      sendJson(socket, { type: 'message_error', to: message.to, error: 'peer_not_found' });
      return;
    }
    sendJson(target.socket, {
      type: 'message',
      from: peerId,
      payload: message.payload,
    });
  });

  socket.on('close', () => {
    if (peers.get(peerId)?.socket === socket) {
      peers.delete(peerId);
      console.log(`[relay] - ${peerId} (${name})`);
      broadcastPeers();
    }
  });

  socket.on('error', (error) => {
    console.warn(`[relay] socket error for ${peerId}:`, error.message);
  });
});

httpServer.listen(port, host, () => {
  console.log(`[relay] MedMesh sync relay listening on ws://${host}:${port}`);
});
