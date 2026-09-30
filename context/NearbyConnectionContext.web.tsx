import React, { createContext, useContext, useRef, useState } from 'react';
import { Platform } from 'react-native';
import NearbyConnectionManager, {
  NearbyConnectionManagerRef,
} from '../components/NearbyConnectionManager.web';

interface NearbyConnectionContextProps {
  connectionStatus: string;
  nearbyPeers: { peerId: string; name: string }[];
  isSyncing: boolean;
  hasSynced: boolean;
  connectedPeer: { peerId: string; name: string } | null;
  connectToPeer: (peerId: string) => void;
  sendTestMessage: () => void;
  startSyncing: () => void;
  stopSyncing: () => void;
  disconnect: () => void;
  setConnectionStatus: (status: string) => void;
  setNearbyPeers: (peers: { peerId: string; name: string }[]) => void;
  setConnectedPeer: (peer: { peerId: string; name: string } | null) => void;
  setHasSynced: (synced: boolean) => void;
}

const NearbyConnectionContext = createContext<NearbyConnectionContextProps | undefined>(
  undefined
);

export const useNearbyConnection = () => {
  const context = useContext(NearbyConnectionContext);
  if (!context) {
    throw new Error(
      'useNearbyConnection must be used within a NearbyConnectionProvider'
    );
  }
  return context;
};

export const NearbyConnectionProvider = ({ children }: { children: React.ReactNode }) => {
  const [connectionStatus, setConnectionStatus] = useState('disconnected');
  const [nearbyPeers, setNearbyPeers] = useState<{ peerId: string; name: string }[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);
  const [hasSynced, setHasSynced] = useState(false);
  const [connectedPeer, setConnectedPeer] = useState<{ peerId: string; name: string } | null>(null);
  const nearbyConnectionManagerRef = useRef<NearbyConnectionManagerRef>(null);

  const connectToPeer = (peerId: string) => {
    console.log('Web connecting to peer:', peerId);
    if (nearbyConnectionManagerRef.current) {
      nearbyConnectionManagerRef.current.connectToPeer(peerId);
    }
  };

  const sendTestMessage = () => {
    if (nearbyConnectionManagerRef.current) {
      nearbyConnectionManagerRef.current.sendTestMessage();
    }
  };

  const startSyncing = () => {
    setIsSyncing(true);
  };

  const stopSyncing = () => {
    setIsSyncing(false);
  };

  const disconnect = () => {
    if (nearbyConnectionManagerRef.current) {
      nearbyConnectionManagerRef.current.disconnect();
    }
  };

  return (
    <NearbyConnectionContext.Provider
      value={{
        connectionStatus,
        nearbyPeers,
        isSyncing,
        hasSynced,
        connectedPeer,
        connectToPeer,
        sendTestMessage,
        startSyncing,
        stopSyncing,
        disconnect,
        setConnectionStatus,
        setNearbyPeers,
        setConnectedPeer,
        setHasSynced,
      }}
    >
      <NearbyConnectionManager ref={nearbyConnectionManagerRef} />
      {children}
    </NearbyConnectionContext.Provider>
  );
};