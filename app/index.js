import { Redirect } from 'expo-router';
import React from 'react';
import { useAuth } from '../src/context/AuthContext';

export default function Home() {
  const { isAuthenticated, role } = useAuth();

  // A restored session lands on its dashboard (the lock overlay protects it
  // until the password/biometrics are verified again).
  if (isAuthenticated && role) {
    return <Redirect href={role === 'doctor' ? '/doctor/dashboard' : '/patient'} />;
  }

  return <Redirect href="/onboarding" />;
}
