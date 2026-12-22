import React from 'react';
import { StyleSheet, View } from 'react-native';
import LockScreen from './LockScreen';
import { useAuth } from '../src/context/AuthContext';

/**
 * Overlays the lock screen over the current route while a session is locked,
 * keeping the underlying navigator mounted so unlocking returns to the exact
 * screen the user was on.
 */
export function AppLock({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLocked } = useAuth();
  const showLock = isAuthenticated && isLocked;

  return (
    <View style={styles.container}>
      <View style={styles.content}>{children}</View>
      {showLock && (
        <View style={StyleSheet.absoluteFill} pointerEvents="auto">
          <LockScreen />
        </View>
      )}
    </View>
  );
}

export default AppLock;

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flex: 1,
  },
});
