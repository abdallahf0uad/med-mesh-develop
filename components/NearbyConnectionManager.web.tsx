import { forwardRef, useEffect, useImperativeHandle, useState } from 'react';
import { useNearbyConnection } from '../context/NearbyConnectionContext';
import { getNearbyConnections } from '../src/utils/webNearbyStub';

export interface NearbyConnectionManagerRef {
  connectToPeer: (peerId: string) => void;
  disconnect: () => void;
  sendTestMessage: () => void;
}

const NearbyConnectionManager = forwardRef<NearbyConnectionManagerRef, {}>(
  function NearbyConnectionManager(props, ref) {
    const {
      setConnectionStatus,
      setNearbyPeers,
      setConnectedPeer,
      nearbyPeers,
    } = useNearbyConnection();
    const [connectedPeerId, setConnectedPeerId] = useState<string | null>(null);
    const [nearbyConnections] = useState(() => getNearbyConnections());

    useEffect(() => {
      let stopOperation: (() => void) | undefined;

      const startOperation = async () => {
        try {
          console.log('Starting web nearby connections simulation...');
          // Simulate web discovery
          await nearbyConnections.startDiscovery('Peer-Device');
          console.log('Web discovery started');
          stopOperation = () => {
            console.log('Stopping web discovery...');
            nearbyConnections.stopDiscovery();
          };
        } catch (error) {
          console.error('Failed to start web discovery:', error);
        }
      };

      startOperation();

      // Register web event listeners
      const listeners: (() => void)[] = [];

      const onInvitationReceived = ({ peerId, name }: { peerId: string; name: string }) => {
        console.log(`Web invitation received from ${name} (${peerId})`);
        nearbyConnections.acceptConnection(peerId);
      };
      nearbyConnections.on('invitationReceived', onInvitationReceived);
      listeners.push(() => nearbyConnections.off('invitationReceived', onInvitationReceived));

      const onConnected = ({ peerId, name }: { peerId: string; name: string }) => {
        console.log(`Web connected to ${name} (${peerId})`);
        setConnectedPeerId(peerId);
        setConnectionStatus('connected');
        setConnectedPeer({ peerId, name });
      };
      nearbyConnections.on('connected', onConnected);
      listeners.push(() => nearbyConnections.off('connected', onConnected));

      const onDisconnected = ({ peerId }: { peerId: string }) => {
        console.log(`Web disconnected from ${peerId}`);
        setConnectedPeerId(null);
        setConnectionStatus('disconnected');
        setConnectedPeer(null);
      };
      nearbyConnections.on('disconnected', onDisconnected);
      listeners.push(() => nearbyConnections.off('disconnected', onDisconnected));

      const onTextReceived = ({ peerId, text }: { peerId: string; text: string }) => {
        console.log(`Web message from ${peerId}: ${text}`);
        // Simulate sync notification
        setTimeout(() => {
          alert('Synced', 'Your devices are now synced.');
        }, 1000);
      };
      nearbyConnections.on('textReceived', onTextReceived);
      listeners.push(() => nearbyConnections.off('textReceived', onTextReceived));

      const onPeerFound = ({ peerId, name }: { peerId: string; name: string }) => {
        console.log(`Web found peer: ${name} (${peerId})`);
        if (!nearbyPeers.some((p) => p.peerId === peerId)) {
          setNearbyPeers([...nearbyPeers, { peerId, name }]);
        }
      };
      nearbyConnections.on('peerFound', onPeerFound);
      listeners.push(() => nearbyConnections.off('peerFound', onPeerFound));

      const onPeerLost = ({ peerId }: { peerId: string }) => {
        console.log(`Web lost peer: ${peerId}`);
        setNearbyPeers(nearbyPeers.filter((p) => p.peerId !== peerId));
      };
      nearbyConnections.on('peerLost', onPeerLost);
      listeners.push(() => nearbyConnections.off('peerLost', onPeerLost));

      return () => {
        stopOperation?.();
        listeners.forEach((unsubscribe) => unsubscribe());
      };
    }, [setConnectionStatus, setNearbyPeers, setConnectedPeer, nearbyPeers, nearbyConnections]);

    const connectToPeer = async (peerId: string) => {
      try {
        console.log(`Web attempting to connect to peer: ${peerId}`);
        if (connectedPeerId === peerId) {
          console.log('Already connected to this peer.');
          return;
        }
        if (connectedPeerId) {
          console.log('Disconnecting previous connection...');
          setConnectedPeerId(null);
        }
        await nearbyConnections.requestConnection(peerId);
        console.log(`Web connection request sent to: ${peerId}`);
      } catch (err) {
        console.error('Web connection error:', err);
      }
    };

    const sendTestMessage = async () => {
      if (!connectedPeerId) {
        console.log('Not connected.');
        return;
      }
      try {
        const randomString = Math.random().toString(36).substring(2, 8);
        await nearbyConnections.sendPayload(connectedPeerId, {
          type: 'text',
          data: `Test message: ${randomString}`
        });
        console.log('Web test message sent');
      } catch (err) {
        console.error('Web send error:', err);
      }
    };

    const disconnect = async () => {
      if (connectedPeerId) {
        try {
          console.log(`Web disconnecting from peer: ${connectedPeerId}`);
          setConnectedPeerId(null);
          console.log('Web disconnected successfully');
        } catch (err) {
          console.error('Web disconnect error:', err);
        }
      }
    };

    useImperativeHandle(ref, () => ({
      connectToPeer,
      disconnect,
      sendTestMessage,
    }));

    return null; // This component will have no UI
  }
);

export default NearbyConnectionManager;