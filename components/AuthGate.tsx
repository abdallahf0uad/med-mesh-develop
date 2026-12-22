import { useRouter, useSegments } from 'expo-router';
import React, { useEffect } from 'react';
import { useAuth } from '../src/context/AuthContext';
import { useDatabase } from '../src/context/DatabaseContext';

/**
 * Route-level access control.
 *
 * Screens used to be reachable by deep link (or by any tap) without a password.
 * This gate runs on every navigation and:
 *
 *  - sends unauthenticated users back to the onboarding/login screen,
 *  - blocks profile creation once a device profile exists (that screen would
 *    otherwise overwrite the existing account), unless the owner is signed in
 *    or is in the middle of a sign-up they started from onboarding,
 *  - keeps doctors inside doctor routes and patients inside patient routes.
 */
const PUBLIC_ROUTES = new Set([
  '', // root index redirects to onboarding on its own
  'onboarding',
  'main-access',
]);

const SIGNUP_ROUTES = new Set([
  'doctor/add-profile',
  'doctor/create-password',
  'doctor/verification',
  'doctor/success',
  'patient/add-patient',
  'patient/create-password',
  'patient/success',
]);

export function AuthGate({ children }: { children: React.ReactNode }) {
  const segments = useSegments();
  const router = useRouter();
  const { isAuthenticated, role, setupRole, hasCredential, userId, signOut } = useAuth();
  const { isInitialized, isDeviceSetup, deviceOwner } = useDatabase();

  const path = segments.join('/');

  useEffect(() => {
    if (!isInitialized) return;

    const goTo = (target: string) => {
      if (path !== target) {
        router.replace(target as never);
      }
    };

    // A persisted session that no longer matches this device's profile is
    // stale (profile was recreated or removed); discard it instead of
    // trusting stale role access.
    if (isAuthenticated && (!deviceOwner || deviceOwner.id !== userId || deviceOwner.role !== role)) {
      signOut();
      goTo('/onboarding');
      return;
    }

    if (SIGNUP_ROUTES.has(path)) {
      const routeRole = path.startsWith('doctor/') ? 'doctor' : 'patient';
      const startedHere = setupRole === routeRole && deviceOwner?.role === routeRole;

      // A device that already has a profile but no password is allowed into
      // the matching create-password screen so it can set one. This is the
      // only way to reach those routes without a session or a sign-up flow.
      const passwordSetupOnly =
        (path === 'doctor/create-password' || path === 'patient/create-password') &&
        deviceOwner?.role === routeRole &&
        !hasCredential(deviceOwner.id);

      // Signing up is allowed on an empty device, from an authenticated
      // session (profile edit / password change), or when onboarding started
      // this exact flow. Everything else is a deep-link attempt to overwrite
      // an existing account.
      if (isDeviceSetup && !isAuthenticated && !startedHere && !passwordSetupOnly) {
        goTo('/onboarding');
      }
      return;
    }

    if (PUBLIC_ROUTES.has(path)) {
      return;
    }

    if (!isAuthenticated) {
      goTo('/onboarding');
      return;
    }

    if (path.startsWith('doctor/') && role !== 'doctor') {
      goTo('/patient');
      return;
    }

    if (path.startsWith('patient/') && role !== 'patient') {
      goTo('/doctor/dashboard');
    }
  }, [
    isInitialized,
    isDeviceSetup,
    deviceOwner,
    isAuthenticated,
    role,
    userId,
    setupRole,
    hasCredential,
    path,
    router,
    signOut,
  ]);

  return <>{children}</>;
}

export default AuthGate;
