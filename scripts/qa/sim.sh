#!/usr/bin/env bash
# Drives the Ship Lite phone app in the iPhone Simulator for QA runs.
#
#   bash scripts/qa/sim.sh build            build the phone app for the Simulator
#   bash scripts/qa/sim.sh up               boot the Simulator, install and launch the app
#   bash scripts/qa/sim.sh shot <file.png>  screenshot the phone screen
#   bash scripts/qa/sim.sh open <url>       open a link in the app (e.g. a chat link)
#   bash scripts/qa/sim.sh relaunch         restart the app (fresh state on screen)
#   bash scripts/qa/sim.sh down             shut the Simulator down
#
# Taps and typing go through computer use on the Simulator window (or AXe, if
# it is installed: `axe tap --label "Settings" --udid $UDID`).
set -euo pipefail

MOBILE="${SHIPLITE_MOBILE:-$HOME/ShipStudio/ship-lite-mobile}"
BUILD="$MOBILE/../build-sim"
BUNDLE="com.adamwhitten.shiplite"
DEVICE_NAME="${QA_DEVICE:-iPhone 17 Pro}"

udid() {
  xcrun simctl list devices available | grep -F "    $DEVICE_NAME (" | head -1 |
    sed -E 's/.*\(([0-9A-F-]{36})\).*/\1/'
}

app_path() {
  find "$BUILD/Build/Products/Release-iphonesimulator" -maxdepth 1 -name "*.app" | head -1
}

UDID="$(udid)"
[ -n "$UDID" ] || { echo "No Simulator named '$DEVICE_NAME'." >&2; exit 1; }

case "${1:-}" in
  build)
    xcodebuild -workspace "$MOBILE/ios/ShipLite.xcworkspace" -scheme ShipLite \
      -configuration Release -sdk iphonesimulator -destination "id=$UDID" \
      -derivedDataPath "$BUILD" build | tail -3
    ;;
  up)
    APP="$(app_path)"
    [ -n "$APP" ] || { echo "Phone app not built yet: run 'sim.sh build' first." >&2; exit 1; }
    xcrun simctl boot "$UDID" 2>/dev/null || true
    open -a Simulator --args -CurrentDeviceUDID "$UDID"
    xcrun simctl bootstatus "$UDID" -b >/dev/null
    xcrun simctl ui "$UDID" appearance dark
    xcrun simctl install "$UDID" "$APP"
    xcrun simctl launch "$UDID" "$BUNDLE" >/dev/null
    echo "Simulator $DEVICE_NAME ($UDID) is up with the app running."
    ;;
  shot)
    xcrun simctl io "$UDID" screenshot "${2:?file.png}" >/dev/null 2>&1
    echo "${2}"
    ;;
  open)
    xcrun simctl openurl "$UDID" "${2:?url}"
    ;;
  relaunch)
    xcrun simctl terminate "$UDID" "$BUNDLE" 2>/dev/null || true
    xcrun simctl launch "$UDID" "$BUNDLE" >/dev/null
    ;;
  down)
    xcrun simctl shutdown "$UDID"
    ;;
  udid)
    echo "$UDID"
    ;;
  *)
    sed -n '2,12p' "$0"
    exit 1
    ;;
esac
