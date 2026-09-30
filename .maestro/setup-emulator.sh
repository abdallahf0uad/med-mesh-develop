#!/bin/bash
# Run once after creating/wiping an Android emulator (or on every CI run — idempotent).
# Disables lockscreen and autofill so they don't interfere with Maestro E2E tests.

set -e

echo "Waiting for device..."
adb wait-for-device

echo "Disabling lockscreen..."
adb shell locksettings set-disabled true 2>/dev/null || true
adb shell input keyevent KEYCODE_WAKEUP 2>/dev/null || true

echo "Marking device as provisioned..."
adb shell settings put global device_provisioned 1 || true
adb shell settings put secure user_setup_complete 1 || true

echo "Disabling autofill framework..."
adb shell settings put secure autofill_service null || true

echo "Done."
