import { Redirect } from 'expo-router';
import React from 'react';

export default function Home() {
  // Use Redirect component instead of useEffect navigation
  return <Redirect href="/onboarding" />;
}
