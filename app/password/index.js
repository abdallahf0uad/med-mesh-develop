import { Redirect } from 'expo-router';
import React from 'react';

/**
 * Legacy password screen.
 *
 * Passwords are now verified by the auth layer (`src/context/AuthContext`)
 * from the onboarding and main-access screens, so this route only exists to
 * avoid breaking old links.
 */
export default function PasswordPage() {
  return <Redirect href="/onboarding" />;
}
