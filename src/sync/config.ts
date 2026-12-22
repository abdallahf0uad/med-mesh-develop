export type SyncTransportMode = 'nearby' | 'relay';

export function getSyncTransportMode(): SyncTransportMode {
  const mode = String(process.env.EXPO_PUBLIC_SYNC_TRANSPORT ?? '').toLowerCase();
  return mode === 'relay' ? 'relay' : 'nearby';
}

export function getRelayUrl(): string {
  return process.env.EXPO_PUBLIC_SYNC_RELAY_URL || 'ws://127.0.0.1:8787';
}

export function createLocalSyncId(prefix: string): string {
  const cryptoObj = typeof globalThis !== 'undefined' ? (globalThis as any).crypto : undefined;
  if (cryptoObj && typeof cryptoObj.randomUUID === 'function') {
    return `${prefix}_${cryptoObj.randomUUID()}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
}

export function createFriendlyDeviceName(): string {
  const suffix = Math.random().toString(36).slice(2, 8);
  const platform =
    typeof process !== 'undefined' && process.env?.EXPO_OS
      ? process.env.EXPO_OS
      : 'device';
  return `MedMesh-${platform}-${suffix}`;
}
