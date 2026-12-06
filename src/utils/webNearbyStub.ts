// Web stub for nearby connections
export class WebNearbyConnections {
  private callbacks: { [event: string]: Function[] } = {};

  on(event: string, callback: Function) {
    if (!this.callbacks[event]) {
      this.callbacks[event] = [];
    }
    this.callbacks[event].push(callback);
  }

  off(event: string, callback: Function) {
    if (this.callbacks[event]) {
      this.callbacks[event] = this.callbacks[event].filter(cb => cb !== callback);
    }
  }

  async startDiscovery(_serviceId: string) {
    // Web has no native peer discovery. Devices only appear once real
    // discovery is implemented; nothing is emitted here.
  }

  async stopDiscovery() {
    // No-op on web.
  }

  async requestConnection(_peerId: string) {
    return true;
  }

  async acceptConnection(_peerId: string) {
    return true;
  }

  async sendPayload(_peerId: string, _data: any) {
    return true;
  }
}

let nearbyConnectionsInstance: WebNearbyConnections | null = null;

export function getNearbyConnections(): WebNearbyConnections {
  if (!nearbyConnectionsInstance) {
    nearbyConnectionsInstance = new WebNearbyConnections();
  }
  return nearbyConnectionsInstance;
}