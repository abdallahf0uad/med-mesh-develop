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

  async startDiscovery(serviceId: string) {
    console.log(`Starting discovery for service: ${serviceId}`);
    // Simulate finding peers after a delay
    setTimeout(() => {
      this.emit('peerFound', {
        peerId: 'web_peer_1',
        name: 'Web Device 1',
        endpointId: 'endpoint_1'
      });
    }, 2000);
  }

  async stopDiscovery() {
    console.log('Stopping discovery');
  }

  async requestConnection(peerId: string) {
    console.log(`Requesting connection to: ${peerId}`);
    return true;
  }

  async acceptConnection(peerId: string) {
    console.log(`Accepting connection from: ${peerId}`);
    return true;
  }

  async sendPayload(peerId: string, data: any) {
    console.log(`Sending payload to ${peerId}:`, data);
    return true;
  }

  private emit(event: string, data: any) {
    if (this.callbacks[event]) {
      this.callbacks[event].forEach(callback => callback(data));
    }
  }
}

let nearbyConnectionsInstance: WebNearbyConnections | null = null;

export function getNearbyConnections(): WebNearbyConnections {
  if (!nearbyConnectionsInstance) {
    nearbyConnectionsInstance = new WebNearbyConnections();
  }
  return nearbyConnectionsInstance;
}