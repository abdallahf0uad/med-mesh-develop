import { Stack } from 'expo-router';
import { Platform } from 'react-native';
import { DatabaseProvider, UserProvider } from '../src/context';
import GlobalHeader from '../components/GlobalHeader';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StyleSheet } from 'react-native';
import { installWebAlertFallback } from '../src/utils/webAlert';

// On web `Alert.alert` is a no-op, which hides validation/error messages.
// Install a browser-backed fallback before any screen renders.
installWebAlertFallback();

// Skip NearbyConnectionProvider entirely for web to avoid native module conflicts
let NearbyConnectionProvider = null;
if (Platform.OS !== 'web') {
  NearbyConnectionProvider = require('../context/NearbyConnectionContext').NearbyConnectionProvider;
}

export default function Layout() {
  const StackScreens = () => (
    <>
      <Stack.Screen
        name="index"
        options={{
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="patient/index"
        options={{
          header: () => <GlobalHeader />,
        }}
      />
      <Stack.Screen
        name="patient/add-patient"
        options={{
          header: () => <GlobalHeader />,
        }}
      />
      <Stack.Screen
        name="patient/create-password"
        options={{
          header: () => <GlobalHeader />,
        }}
      />
      <Stack.Screen
        name="doctor/search-patient"
        options={{
          header: () => <GlobalHeader />,
        }}
      />
      <Stack.Screen
        name="doctor/patient-details"
        options={{
          header: () => <GlobalHeader />,
        }}
      />
      <Stack.Screen
        name="doctor/authorize-doctor"
        options={{
          header: () => <GlobalHeader />,
        }}
      />
      <Stack.Screen
        name="doctor/add-profile"
        options={{
          header: () => <GlobalHeader />,
        }}
      />
      <Stack.Screen
        name="doctor/dashboard"
        options={{
          header: () => <GlobalHeader />,
        }}
      />
      <Stack.Screen
        name="doctor/verification"
        options={{
          header: () => <GlobalHeader />,
        }}
      />
      <Stack.Screen
        name="doctor/view-profile"
        options={{
          header: () => <GlobalHeader />,
        }}
      />
      <Stack.Screen
        name="sync/index"
        options={{
          header: () => <GlobalHeader />,
        }}
      />
    </>
  );

  return (
    <DatabaseProvider>
      <UserProvider>
        <SafeAreaView style={styles.container}>
          {Platform.OS === 'web' || !NearbyConnectionProvider ? (
            <Stack>
              <StackScreens />
            </Stack>
          ) : (
            <NearbyConnectionProvider>
              <Stack>
                <StackScreens />
              </Stack>
            </NearbyConnectionProvider>
          )}
        </SafeAreaView>
      </UserProvider>
    </DatabaseProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});