import 'react-native-get-random-values';
import { Stack } from 'expo-router';
import { Platform } from 'react-native';
import { DatabaseProvider, UserProvider, AuthProvider } from '../src/context';
import { AppLock } from '../components/AppLock';
import { AuthGate } from '../components/AuthGate';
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

// Screens that show the shared MedMesh header. Every other route renders
// without a header, because each screen draws its own title.
const HEADER_SCREENS = [
  'patient/index',
  'patient/add-patient',
  'patient/create-password',
  'doctor/search-patient',
  'doctor/patient-details',
  'doctor/authorize-doctor',
  'doctor/add-profile',
  'doctor/dashboard',
  'doctor/verification',
  'doctor/view-profile',
  'sync/index',
];

export default function Layout() {
  // NOTE: these `<Stack.Screen>` elements must be direct children of `<Stack>`
  // (a fragment is fine). Wrapping them in a component hides them from React
  // Navigation, so none of the options below would be applied and the raw route
  // name (e.g. "patient/add-patient") would show up in the header instead.
  const stackScreens = (
    <>
      {HEADER_SCREENS.map((name) => (
        <Stack.Screen
          key={name}
          name={name}
          options={{
            headerShown: true,
            header: () => <GlobalHeader />,
          }}
        />
      ))}
    </>
  );

  return (
    <DatabaseProvider>
      <UserProvider>
        <AuthProvider>
          <SafeAreaView style={styles.container}>
            <AppLock>
              {/* AuthGate redirects to onboarding until a password has been
                  accepted, and blocks cross-role routes. */}
              <AuthGate>
                {Platform.OS === 'web' || !NearbyConnectionProvider ? (
                  <Stack screenOptions={{ headerShown: false, contentStyle: styles.contentStyle }}>{stackScreens}</Stack>
                ) : (
                  <NearbyConnectionProvider>
                    <Stack screenOptions={{ headerShown: false, contentStyle: styles.contentStyle }}>{stackScreens}</Stack>
                  </NearbyConnectionProvider>
                )}
              </AuthGate>
            </AppLock>
          </SafeAreaView>
        </AuthProvider>
      </UserProvider>
    </DatabaseProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F3F9F9',
  },
  contentStyle: {
    maxWidth: 600,
    width: '100%',
    alignSelf: 'center',
  },
});
