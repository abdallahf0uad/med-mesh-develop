import { Platform } from 'react-native';

/**
 * Platform system UI font.
 *
 * Screens used to hard-code `'Arial, sans-serif'`, which looks foreign on both
 * mobile platforms (and is missing on some Android builds). Using the system
 * font keeps text native: San Francisco on iOS, Roboto on Android, and the
 * browser's own UI stack on web.
 */
export const Fonts = {
  system: Platform.select({
    ios: 'System',
    android: 'sans-serif',
    web: 'system-ui',
    default: 'System',
  }),
} as const;

export default Fonts;
