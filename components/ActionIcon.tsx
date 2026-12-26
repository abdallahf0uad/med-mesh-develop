import React from 'react';
import { Ionicons } from '@expo/vector-icons';
import { StyleProp, TextStyle } from 'react-native';

export type ActionIconName = 'back' | 'login' | 'logout' | 'unlock' | 'home' | 'enter';

const ICON_NAMES: Record<ActionIconName, React.ComponentProps<typeof Ionicons>['name']> = {
  back: 'arrow-back-outline',
  login: 'log-in-outline',
  logout: 'log-out-outline',
  unlock: 'lock-open-outline',
  home: 'home-outline',
  enter: 'arrow-forward-outline',
};

/** Consistent navigation/action icon used beside buttons across screens. */
export function ActionIcon({
  name,
  size = 20,
  color = '#0F8B8D',
  style,
}: {
  name: ActionIconName;
  size?: number;
  color?: string;
  style?: StyleProp<TextStyle>;
}) {
  return (
    <Ionicons
      name={ICON_NAMES[name]}
      size={size}
      color={color}
      style={style}
      accessibilityLabel={`${name}-icon`}
    />
  );
}
