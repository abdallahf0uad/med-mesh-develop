#!/usr/bin/env bash
# Runs the full Maestro suite against the native Android app.
#
# Order matters:
#   - doctor-login depends on doctor-signup having just run
#   - patient-login / patient-persistence do their own /cleanup, so they're independent
#   - pm clear between role transitions wipes AsyncStorage (where Pouch lives on native)
#
# Usage: .maestro/run-all.sh

set -uo pipefail

APP_ID="com.thamidmiah05.medmesh"
APK_PATH="android/app/build/outputs/apk/release/app-release.apk"

MAESTRO_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$MAESTRO_DIR/.."

PASS=0
FAIL=0
FAILED_TESTS=()

reset_app() {
  adb shell am force-stop "$APP_ID" >/dev/null 2>&1 || true
  adb shell pm clear "$APP_ID" >/dev/null
  # Re-grant runtime perms wiped by pm clear so the location dialog doesn't appear.
  adb shell pm grant "$APP_ID" android.permission.ACCESS_FINE_LOCATION 2>/dev/null || true
  adb shell pm grant "$APP_ID" android.permission.ACCESS_COARSE_LOCATION 2>/dev/null || true
  adb shell pm grant "$APP_ID" android.permission.NEARBY_WIFI_DEVICES 2>/dev/null || true
}

run_test() {
  local name="$1"
  echo ""
  echo "============================================"
  echo "  $name"
  echo "============================================"
  if maestro test ".maestro/$name.yaml"; then
    PASS=$((PASS + 1))
  else
    FAIL=$((FAIL + 1))
    FAILED_TESTS+=("$name")
  fi
}

# ----- Pre-flight checks -----
echo "Pre-flight checks..."

if ! command -v maestro >/dev/null; then
  echo "  FAIL: maestro CLI not found. Install: curl -fsSL https://get.maestro.mobile.dev | bash"
  exit 1
fi

if ! command -v adb >/dev/null; then
  echo "  FAIL: adb not found. Add \$ANDROID_HOME/platform-tools to PATH."
  exit 1
fi

if ! adb devices | grep -qE "device$"; then
  echo "  FAIL: no Android device/emulator online."
  exit 1
fi

if [[ ! -f "$APK_PATH" ]]; then
  echo "  FAIL: release APK not found at $APK_PATH"
  echo "    Build it with: cd android && JAVA_HOME=\$(/usr/libexec/java_home -v 17) ./gradlew assembleRelease"
  exit 1
fi

# Install (or reinstall) the release APK so we always test the current build.
echo "  Installing $APK_PATH..."
adb install -r "$APK_PATH" >/dev/null

echo "  OK: emulator online, APK installed"

# ----- Suite -----
# Order: doctor-signup creates the doctor profile; doctor-login (which covers
# cold-start session lock, sign out and password sign in) and doctor-add-patient
# reuse it. After that block, pm clear before the patient-only tests so the
# patient slate is fresh.

reset_app
run_test doctor-signup
run_test doctor-login
run_test doctor-add-patient

reset_app
run_test patient-signup
run_test patient-login

# ----- Summary -----
echo ""
echo "============================================"
echo "  Results: $PASS passed, $FAIL failed"
echo "============================================"
if [[ $FAIL -gt 0 ]]; then
  echo "Failed: ${FAILED_TESTS[*]}"
  exit 1
fi
