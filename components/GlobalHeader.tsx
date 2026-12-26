import { useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useNearbyConnection } from '../context/NearbyConnectionContext';
import { useAuth } from '../src/context/AuthContext';
import PasswordPrompt from './PasswordPrompt';
import { ActionIcon } from './ActionIcon';

export default function GlobalHeader() {
  const router = useRouter();
  const { confirmPassword } = useAuth();
  const { connectionStatus, disconnect, connectedPeer } = useNearbyConnection();
  const [promptVisible, setPromptVisible] = useState(false);
  const animatedValue = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const scrollAnimation = Animated.loop(
      Animated.timing(animatedValue, {
        toValue: 1,
        duration: 10000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    scrollAnimation.start();
    return () => scrollAnimation.stop();
  }, [animatedValue]);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    }
  };

  const handleConnect = () => {
    setPromptVisible(true);
  };

  const handlePasswordSubmit = async (password: string): Promise<string | null> => {
    // Syncing moves medical data between devices, so it needs the account
    // password rather than a simple confirmation tap.
    const error = await confirmPassword(password);
    if (error) {
      return error;
    }

    setPromptVisible(false);
    router.push('/sync');
    return null;
  };

  const connectionText =
    connectionStatus === 'connected'
      ? `Connected to ${connectedPeer?.name} (${connectedPeer?.peerId})`
      : 'Not Connected';

  return (
    <View style={styles.container}>
      <PasswordPrompt
        visible={promptVisible}
        onClose={() => setPromptVisible(false)}
        onSubmit={handlePasswordSubmit}
      />
      <View style={styles.connectionStatusContainer}>
        <Animated.Text
          style={[
            styles.connectionStatus,
            {
              transform: [
                {
                  translateX: animatedValue.interpolate({
                    inputRange: [0, 1],
                    outputRange: [100, -100], // Adjust this based on text length
                  }),
                },
              ],
            },
          ]}
        >
          {connectionText}
        </Animated.Text>
      </View>

      {connectionStatus === 'connected' ? (
        <View style={styles.buttonContainer}>
          <TouchableOpacity style={styles.syncButton} onPress={handleConnect}>
            <Text style={styles.buttonText}>Sync</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.disconnectButton} onPress={disconnect}>
            <Text style={styles.buttonText}>Disconnect</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <TouchableOpacity style={styles.connectButton} onPress={handleConnect}>
          <ActionIcon name="login" size={16} color="#ffffff" style={{ marginRight: 6 }} />
          <Text style={styles.buttonText}>Connect</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 10,
    backgroundColor: '#F3F9F9',
    borderBottomWidth: 1,
    borderBottomColor: '#D6E6E8',
  },
  connectionStatusContainer: {
    flex: 1,
    overflow: 'hidden',
    marginHorizontal: 10,
  },
  connectionStatus: {
    fontSize: 16,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  buttonContainer: {
    flexDirection: 'row',
  },
  syncButton: {
    backgroundColor: '#16A085',
    padding: 10,
    borderRadius: 5,
    marginLeft: 10,
  },
  disconnectButton: {
    backgroundColor: '#D64545',
    padding: 10,
    borderRadius: 5,
    marginLeft: 10,
  },
  connectButton: {
    backgroundColor: '#0F8B8D',
    padding: 10,
    borderRadius: 5,
    flexDirection: 'row',
    alignItems: 'center',
  },
  buttonText: {
    color: '#fff',
    fontWeight: 'bold',
  },
});
