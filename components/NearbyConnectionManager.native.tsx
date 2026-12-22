import * as NearbyConnections from 'expo-nearby-connections';
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { Platform } from 'react-native';
import {
  PERMISSIONS,
  RESULTS,
  checkMultiple,
  requestMultiple,
} from 'react-native-permissions';
import { useNearbyConnection } from '../context/NearbyConnectionContext';
import { getRelayUrl, getSyncTransportMode } from '../src/sync/config';
import { SyncService } from '../src/sync/SyncService';
import { NearbyTransport } from '../src/sync/transports/NearbyTransport';
import { RelayClient } from '../src/sync/transports/RelayClient';

export interface NearbyConnectionManagerRef {
  connectToPeer: (peerId: string) => void;
  disconnect: () => void;
}

const CONNECTION_TIMEOUT_MS = 20000;
const NEARBY_STRATEGY = (NearbyConnections as any).Strategy?.P2P_CLUSTER ?? 1;

const NearbyConnectionManager = forwardRef<NearbyConnectionManagerRef, {}>(
  function NearbyConnectionManager(_props, ref) {
    const {
      setConnectionStatus,
      setNearbyPeers,
      setConnectedPeer,
      setHasSynced,
      nearbyPeers,
    } = useNearbyConnection();
    const [localName] = useState(
      () =>
        `MedMesh-${Platform.OS === 'android' ? 'Android' : 'iOS'}-${Math.random()
          .toString(36)
          .slice(2, 8)}`
    );
    const connectedPeerIdRef = useRef<string | null>(null);
    const nearbyPeersRef = useRef(nearbyPeers);
    const relayClientRef = useRef<RelayClient | null>(null);
    const connectionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
      nearbyPeersRef.current = nearbyPeers;
    }, [nearbyPeers]);

    const clearConnectionTimer = () => {
      if (connectionTimerRef.current) {
        clearTimeout(connectionTimerRef.current);
        connectionTimerRef.current = null;
      }
    };

    useEffect(() => {
      let cancelled = false;
      let stopOperation: (() => void) | undefined;
      const listeners: (() => void)[] = [];

      const unsubscribeSession = SyncService.getInstance().onSessionChange(
        (session) => {
          if (session.status === 'completed') {
            setHasSynced(true);
          }
        }
      );

      const requestPermissions = async (): Promise<boolean> => {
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

        const results = await requestMultiple(applicablePermissions);
        return applicablePermissions.every((permission) => isGranted(results[permission]));
      };

      const startRelay = () => {
        const client = new RelayClient({
          url: getRelayUrl(),
          deviceId: SyncService.getInstance().getDeviceId(),
          name: localName,
          onPeersChanged: (peers) => {
            if (cancelled) return;
            nearbyPeersRef.current = peers;
            setNearbyPeers(peers);
          },
          onActivePeerChanged: (peer) => {
            if (cancelled) return;
            if (peer) {
              connectedPeerIdRef.current = peer.peerId;
              setConnectionStatus('connected');
              setConnectedPeer(peer);
            } else {
              connectedPeerIdRef.current = null;
              setConnectionStatus('disconnected');
              setConnectedPeer(null);
            }
          },
        });
        relayClientRef.current = client;
        SyncService.getInstance().setTransport(client);
        client.connect();
        stopOperation = () => {
          client.close();
          relayClientRef.current = null;
          SyncService.getInstance().setTransport(null);
        };
      };

      const startNearby = async () => {
        const transport = new NearbyTransport();
        SyncService.getInstance().setTransport(transport);
        let nearbyStarted = false;
        stopOperation = () => {
          if (nearbyStarted) {
            try {
              NearbyConnections.stopAdvertise();
              NearbyConnections.stopDiscovery();
            } catch (error) {
              console.warn('Failed to stop Nearby operations:', error);
            }
          }
          transport.dispose();
          SyncService.getInstance().setTransport(null);
        };

        listeners.push(
          NearbyConnections.onInvitationReceived(({ peerId, name }) => {
            console.log(`Invitation received from ${name} (${peerId})`);
            Promise.resolve(NearbyConnections.acceptConnection(peerId)).catch(
              (error) => console.error('Failed to accept connection:', error)
            );
          }),
          NearbyConnections.onConnected(({ peerId, name }) => {
            console.log(`Connected to ${name} (${peerId})`);
            clearConnectionTimer();
            connectedPeerIdRef.current = peerId;
            setConnectionStatus('connected');
            setConnectedPeer({ peerId, name });
          }),
          NearbyConnections.onDisconnected(({ peerId }) => {
            console.log(`Disconnected from ${peerId}`);
            if (
              connectedPeerIdRef.current === null ||
              connectedPeerIdRef.current === peerId
            ) {
              clearConnectionTimer();
              connectedPeerIdRef.current = null;
              setConnectionStatus('disconnected');
              setConnectedPeer(null);
            }
          }),
          NearbyConnections.onPeerFound(({ peerId, name }) => {
            console.log(`Found peer: ${name} (${peerId})`);
            const current = nearbyPeersRef.current;
            if (!current.some((peer) => peer.peerId === peerId)) {
              const next = [...current, { peerId, name }];
              nearbyPeersRef.current = next;
              setNearbyPeers(next);
            }
          }),
          NearbyConnections.onPeerLost(({ peerId }) => {
            console.log(`Lost peer: ${peerId}`);
            const next = nearbyPeersRef.current.filter(
              (peer) => peer.peerId !== peerId
            );
            nearbyPeersRef.current = next;
            setNearbyPeers(next);
          })
        );

        try {
          const granted = await requestPermissions();
          if (cancelled) return;
          if (!granted) {
            console.warn(
              'Nearby sync is off: Bluetooth/Location permissions were not granted.'
            );
            setConnectionStatus('disconnected');
            return;
          }

          if (typeof (NearbyConnections as any).isPlayServicesAvailable === 'function') {
            const playServicesAvailable = await (NearbyConnections as any).isPlayServicesAvailable();
            if (!playServicesAvailable) {
              console.warn(
                'Nearby sync unavailable: Google Play Services is not available on this device.'
              );
              setConnectionStatus('disconnected');
              return;
            }
          }
          if (cancelled) return;

          await NearbyConnections.startAdvertise(localName, NEARBY_STRATEGY);
          await NearbyConnections.startDiscovery(localName, NEARBY_STRATEGY);
          nearbyStarted = true;
          console.log(`Advertising and discovering as ${localName}`);
        } catch (error) {
          // Unavailable hardware (emulator, disabled radio) is not a crash.
          console.warn('Nearby sync unavailable:', error);
          if (!cancelled) {
            setConnectionStatus('disconnected');
          }
        }
      };

      if (getSyncTransportMode() === 'relay') {
        startRelay();
      } else {
        void startNearby();
      }

      return () => {
        cancelled = true;
        clearConnectionTimer();
        stopOperation?.();
        listeners.forEach((unsubscribe) => {
          try {
            unsubscribe();
          } catch (error) {
            console.warn('Failed to remove Nearby listener:', error);
          }
        });
        if (relayClientRef.current) {
          relayClientRef.current.close();
          relayClientRef.current = null;
        }
        SyncService.getInstance().setTransport(null);
        unsubscribeSession();
      };
      // Setters come from useState in the provider and are stable; the local
      // name never changes, so the manager mounts once.
    }, [
      localName,
      setConnectedPeer,
      setConnectionStatus,
      setHasSynced,
      setNearbyPeers,
    ]);

    const connectToPeer = async (peerId: string) => {
      const relay = relayClientRef.current;
      if (relay) {
        try {
          setConnectionStatus('connecting');
          relay.connectToPeer(peerId);
        } catch (error) {
          console.error('Relay connection error:', error);
          setConnectionStatus('disconnected');
        }
        return;
      }

      try {
        console.log(`Attempting to connect to peer: ${peerId}`);
        if (connectedPeerIdRef.current === peerId) {
          return;
        }
        if (connectedPeerIdRef.current) {
          const previousPeer = connectedPeerIdRef.current;
          connectedPeerIdRef.current = null;
          try {
            await NearbyConnections.disconnect(previousPeer);
          } catch (error) {
            console.warn('Failed to disconnect previous peer:', error);
          }
        }
        clearConnectionTimer();
        setConnectionStatus('connecting');
        connectionTimerRef.current = setTimeout(() => {
          connectionTimerRef.current = null;
          if (connectedPeerIdRef.current !== peerId) {
            console.warn(`Connection to ${peerId} timed out.`);
            setConnectionStatus('disconnected');
          }
        }, CONNECTION_TIMEOUT_MS);
        await NearbyConnections.requestConnection(peerId);
      } catch (err) {
        console.error('Connection error:', err);
        clearConnectionTimer();
        setConnectionStatus('disconnected');
      }
    };

    const disconnect = async () => {
      clearConnectionTimer();
      const relay = relayClientRef.current;
      if (relay) {
        relay.disconnectPeer();
        connectedPeerIdRef.current = null;
        setConnectionStatus('disconnected');
        setConnectedPeer(null);
        return;
      }

      const currentPeer = connectedPeerIdRef.current;
      if (currentPeer) {
        try {
          await NearbyConnections.disconnect(currentPeer);
        } catch (err) {
          console.error('Disconnect error:', err);
        }
      }
      connectedPeerIdRef.current = null;
      setConnectionStatus('disconnected');
      setConnectedPeer(null);
    };

    useImperativeHandle(ref, () => ({
      connectToPeer,
      disconnect,
    }));

    return null; // This component will have no UI
  }
);

export default NearbyConnectionManager;
