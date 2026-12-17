import * as NearbyConnections from 'expo-nearby-connections';
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { Alert, Platform } from 'react-native';
import {
  PERMISSIONS,
  RESULTS,
  checkMultiple,
  requestMultiple,
} from 'react-native-permissions';
import { useNearbyConnection } from '../context/NearbyConnectionContext';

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
    const nearbyPeersRef = useRef(nearbyPeers);

    useEffect(() => {
      nearbyPeersRef.current = nearbyPeers;
    }, [nearbyPeers]);

    const requestPermissions = async (): Promise<boolean> => {
      console.log('Requesting permissions...');
      const permissions =
        Platform.OS === 'ios'
          ? [PERMISSIONS.IOS.BLUETOOTH]
          : [
              PERMISSIONS.ANDROID.ACCESS_COARSE_LOCATION,
              PERMISSIONS.ANDROID.ACCESS_FINE_LOCATION,
              PERMISSIONS.ANDROID.BLUETOOTH_ADVERTISE,
              PERMISSIONS.ANDROID.BLUETOOTH_CONNECT,
              PERMISSIONS.ANDROID.BLUETOOTH_SCAN,
              PERMISSIONS.ANDROID.NEARBY_WIFI_DEVICES,
            ];

      const statuses = await checkMultiple(permissions);
      console.log('Permission statuses:', statuses);

      const isGranted = (status: string) => status === RESULTS.GRANTED;

      // `NEARBY_WIFI_DEVICES` only exists on Android 13+, where it reports
      // `unavailable` on older releases. Requiring it there disabled nearby
      // sync entirely, so permissions the OS does not know are ignored.
      const applicablePermissions = permissions.filter(
        (permission) => statuses[permission] !== RESULTS.UNAVAILABLE
      );

      if (applicablePermissions.every((permission) => isGranted(statuses[permission]))) {
        return true;
      }

      console.log('Requesting necessary permissions...');
      const results = await requestMultiple(applicablePermissions);
      return applicablePermissions.every((permission) => isGranted(results[permission]));
    };

    useEffect(() => {
      let stopOperation: (() => void) | undefined;

      const listeners: (() => void)[] = []; // Array to hold unsubscribe functions

      const startOperation = async () => {
        try {
          // Permissions must be granted *before* advertising starts, otherwise
          // the native module fails with a permission error on first launch.
          const granted = await requestPermissions();

          if (!granted) {
            // Normal on emulators and on devices without Bluetooth: nearby sync
            // simply stays off instead of crashing the screen.
            console.warn(
              'Nearby sync is off: Bluetooth permissions were not granted.'
            );
            setConnectionStatus('disconnected');
            return;
          }

          await NearbyConnections.startAdvertise('Peer-Device');
          await NearbyConnections.startDiscovery('Peer-Device');
          console.log('Advertising and discovering as Peer-Device');
          stopOperation = () => {
            console.log('Stopping advertising and discovery...');
            NearbyConnections.stopAdvertise();
            NearbyConnections.stopDiscovery();
          };
        } catch (error) {
          // Unavailable hardware (emulator, disabled radio) is not a crash.
          console.warn('Nearby sync unavailable:', error);
          setConnectionStatus('disconnected');
        }
      };

      startOperation(); // Start advertising/discovery

      // Register listeners and store their unsubscribe functions
      listeners.push(
        NearbyConnections.onInvitationReceived(({ peerId, name }) => {
          console.log(`Invitation received from ${name} (${peerId})`);
          NearbyConnections.acceptConnection(peerId);
        })
      );

      listeners.push(
        NearbyConnections.onConnected(({ peerId, name }) => {
          console.log(`Connected to ${name} (${peerId})`);
          setConnectedPeerId(peerId);
          setConnectionStatus('connected');
          setConnectedPeer({ peerId, name });
        })
      );

      listeners.push(
        NearbyConnections.onDisconnected(({ peerId }) => {
          console.log(`Disconnected from ${peerId}`);
          setConnectedPeerId(null);
          setConnectionStatus('disconnected');
          setConnectedPeer(null);
        })
      );

      listeners.push(
        NearbyConnections.onTextReceived(({ peerId, text }) => {
          console.log(`Message from ${peerId}: ${text}`);
          Alert.alert('Syncing...', 'Please wait a moment.');
          const timer = setTimeout(() => {
            Alert.alert('Synced', 'Your devices are now synced.');
          }, 1500);
          return () => clearTimeout(timer);
        })
      );

      listeners.push(
        NearbyConnections.onPeerFound(({ peerId, name }) => {
          console.log(`Found peer: ${name} (${peerId})`);
          const current = nearbyPeersRef.current;
          if (!current.some((p) => p.peerId === peerId)) {
            const next = [...current, { peerId, name }];
            nearbyPeersRef.current = next;
            setNearbyPeers(next);
          }
        })
      );

      listeners.push(
        NearbyConnections.onPeerLost(({ peerId }) => {
          console.log(`Lost peer: ${peerId}`);
          const next = nearbyPeersRef.current.filter((p) => p.peerId !== peerId);
          nearbyPeersRef.current = next;
          setNearbyPeers(next);
        })
      );

      // Return a single cleanup function
      return () => {
        stopOperation?.(); // Stop advertising/discovery
        listeners.forEach((unsubscribe) => unsubscribe()); // Unsubscribe all listeners
      };
      // Peer updates use functional setters, so discovery is NOT restarted every
      // time a peer is found or lost.
    }, [setConnectionStatus, setNearbyPeers, setConnectedPeer]);

    const connectToPeer = async (peerId: string) => {
      try {
        console.log(`Attempting to connect to peer: ${peerId}`);
        if (connectedPeerId === peerId) {
          console.log('Already connected to this peer.');
          return;
        }
        if (connectedPeerId) {
          console.log('Disconnecting previous connection...');
          await NearbyConnections.disconnect(connectedPeerId);
          setConnectedPeerId(null);
        }
        await NearbyConnections.requestConnection(peerId);
        console.log(`Connection request sent to: ${peerId}`);
      } catch (err) {
        console.error('Connection error:', err);
      }
    };

    const sendTestMessage = async () => {
      if (!connectedPeerId) {
        console.log('Not connected.');
        return;
      }
      try {
        const randomString = Math.random().toString(36).substring(2, 8);
        await NearbyConnections.sendText(
          connectedPeerId,
          `Test message: ${randomString}`
        );
        console.log('Test message sent');
      } catch (err) {
        console.error('Send error:', err);
      }
    };

    const disconnect = async () => {
      if (connectedPeerId) {
        try {
          console.log(`Disconnecting from peer: ${connectedPeerId}`);
          await NearbyConnections.disconnect(connectedPeerId);
          console.log('Disconnected successfully');
          setConnectedPeerId(null);
        } catch (err) {
          console.error('Disconnect error:', err);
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
