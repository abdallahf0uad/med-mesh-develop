/**
 * Web fallback for React Native's Alert.
 *
 * `react-native-web` ships `Alert` as a no-op (`static alert() {}`), so every
 * `Alert.alert(...)` call in the app silently disappears in the browser. That
 * makes validation and error messages invisible on web, leaving users stuck on
 * a screen with no feedback.
 *
 * `installWebAlertFallback()` replaces the no-op with a browser-native dialog so
 * all existing call sites keep working on every platform.
 */
import { Alert, Platform } from 'react-native';

type AlertButtonStyle = 'default' | 'cancel' | 'destructive';

interface AlertButton {
  text?: string;
  onPress?: () => void;
  style?: AlertButtonStyle;
}

const PATCH_FLAG = '__medmeshWebAlertInstalled';

function buildMessage(title?: string, message?: string): string {
  return [title, message].filter((part) => Boolean(part && String(part).trim())).join('\n\n');
}

function webAlert(title?: string, message?: string, buttons?: AlertButton[]): void {
  if (typeof window === 'undefined') {
    return;
  }

  const text = buildMessage(title, message);
  const list = Array.isArray(buttons) ? buttons : [];

  // Two-or-more buttons: treat a `cancel` styled button as the dismissal path
  // and the remaining one as confirmation.
  if (list.length >= 2) {
    const cancelButton = list.find((button) => button?.style === 'cancel');
    const confirmButton = list.find((button) => button?.style !== 'cancel') ?? list[list.length - 1];

    if (cancelButton) {
      const confirmed = window.confirm(text);
      if (confirmed) {
        confirmButton?.onPress?.();
      } else {
        cancelButton?.onPress?.();
      }
      return;
    }
  }

  // Single-button (or no buttons): acknowledge then run the handler.
  window.alert(text);
  list[0]?.onPress?.();
}

export function installWebAlertFallback(): void {
  if (Platform.OS !== 'web') {
    return;
  }

  const alertObject = Alert as unknown as Record<string, unknown> & {
    alert: typeof Alert.alert;
  };

  if (alertObject[PATCH_FLAG]) {
    return;
  }

  alertObject.alert = webAlert as unknown as typeof Alert.alert;
  alertObject[PATCH_FLAG] = true;
}

export default installWebAlertFallback;
