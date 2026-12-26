import React from 'react';
import { StyleSheet, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { ActionIcon } from './ActionIcon';

/** Top-of-page back button with a safe fallback when there is no screen history. */
export function BackButton({
  fallback = '/onboarding',
  size = 24,
  color = '#0F8B8D',
  accessibilityLabel = 'Back',
  floating = false,
}: {
  fallback?: string;
  size?: number;
  color?: string;
  accessibilityLabel?: string;
  /** Pins the button to the top-left corner of a centered header. */
  floating?: boolean;
}) {
  const router = useRouter();

  return (
    <TouchableOpacity
      style={[styles.button, floating && styles.floating]}
      onPress={() =>
        router.canGoBack() ? router.back() : router.replace(fallback as never)
      }
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
    >
      <ActionIcon name="back" size={size} color={color} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 18,
  },
  floating: {
    position: 'absolute',
    left: 12,
    top: 12,
    zIndex: 2,
  },
});
