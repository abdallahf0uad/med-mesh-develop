/**
 * Native-module mocks for Jest. The app talks to secure storage, AsyncStorage,
 * the router and the nearby-connections native module; none of those exist in
 * Node, so every call is stubbed here.
 */

jest.mock('expo-secure-store', () => {
  const store = new Map();
  return {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => {
      store.set(key, value);
    },
    deleteItem: (key) => {
      store.delete(key);
    },
    getItemAsync: async (key) => store.get(key) ?? null,
    setItemAsync: async (key, value) => {
      store.set(key, value);
    },
    deleteItemAsync: async (key) => {
      store.delete(key);
    },
  };
});

jest.mock('react-native-get-random-values', () => ({}));

jest.mock('@react-native-async-storage/async-storage', () => ({
  setItem: jest.fn(async () => {}),
  getItem: jest.fn(async () => null),
  removeItem: jest.fn(async () => {}),
  getAllKeys: jest.fn(async () => []),
  multiGet: jest.fn(async () => []),
  multiSet: jest.fn(async () => {}),
  multiRemove: jest.fn(async () => {}),
}));

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
    canGoBack: () => false,
  }),
  useLocalSearchParams: () => ({}),
  useFocusEffect: () => {},
  Stack: { Screen: () => null },
}));

jest.mock('expo-nearby-connections', () => ({
  onInvitationReceived: jest.fn(() => jest.fn()),
  onConnected: jest.fn(() => jest.fn()),
  onDisconnected: jest.fn(() => jest.fn()),
  onTextReceived: jest.fn(() => jest.fn()),
  onPeerFound: jest.fn(() => jest.fn()),
  onPeerLost: jest.fn(() => jest.fn()),
  acceptConnection: jest.fn(async () => {}),
  requestConnection: jest.fn(async () => true),
  disconnect: jest.fn(async () => {}),
  sendText: jest.fn(async () => {}),
  startAdvertising: jest.fn(async () => {}),
  startDiscovery: jest.fn(async () => {}),
  stopAll: jest.fn(async () => {}),
}));

jest.mock('expo-image', () => {
  const React = require('react');
  const { View } = require('react-native');
  return { Image: React.forwardRef((props, ref) => React.createElement(View, { ...props, ref })) };
});

jest.mock('expo-local-authentication', () => ({
  hasHardwareAsync: jest.fn(async () => false),
  isEnrolledAsync: jest.fn(async () => false),
  authenticateAsync: jest.fn(async () => ({ success: false })),
}));

jest.mock('@expo/vector-icons', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    Ionicons: ({ accessibilityLabel, testID, style }: any) =>
      React.createElement(View, { accessibilityLabel, testID, style }),
  };
});

// Silence the expected React Native act() noise in render tests.
globalThis.__DEV__ = true;
