#!/usr/bin/env bash
# Ρυθμίζει το έργο iOS που φτιάχνει το «npx cap add ios»: εικονίδιο, οθόνη έναρξης, μόνο iPhone, όνομα, έκδοση.
# Configures the generated iOS project (icon, splash, iPhone only, display name, version). Runs on Codemagic (macOS).
# Usage: ./ios-setup.sh <build-number>
set -euo pipefail
cd "$(dirname "$0")"
BUILD="${1:-1}"
VERSION="$(node -p "require('./package.json').version")"
NAME="$(node -p "require('./capacitor.config.json').appName")"
APP=ios/App/App
PBX=ios/App/App.xcodeproj/project.pbxproj
PL=$APP/Info.plist

cp resources/icon-1024.png "$APP/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png"
for f in splash-2732x2732.png splash-2732x2732-1.png splash-2732x2732-2.png; do
  cp resources/splash-2732.png "$APP/Assets.xcassets/Splash.imageset/$f"
done

perl -pi -e 's/TARGETED_DEVICE_FAMILY = "1,2";/TARGETED_DEVICE_FAMILY = 1;/g' "$PBX"
perl -pi -e "s/CURRENT_PROJECT_VERSION = [^;]*;/CURRENT_PROJECT_VERSION = $BUILD;/g; s/MARKETING_VERSION = [^;]*;/MARKETING_VERSION = $VERSION;/g" "$PBX"

pset() { /usr/libexec/PlistBuddy -c "Delete :$1" "$PL" >/dev/null 2>&1 || true; /usr/libexec/PlistBuddy -c "Add :$1 $2 $3" "$PL"; }
pset CFBundleDisplayName string "$NAME"
pset ITSAppUsesNonExemptEncryption bool false
# Η κάρτα υγείας έχει υπογραφή με το δάχτυλο και το γυμναστήριο ανεβάζει λογότυπο: φωτογραφίες μόνο όταν το ζητήσει ο χρήστης.
pset NSPhotoLibraryUsageDescription string "Η εφαρμογή ανοίγει τις φωτογραφίες σου μόνο όταν διαλέγεις μία (π.χ. λογότυπο γυμναστηρίου). / The app opens your photos only when you pick one (e.g. a gym logo)."
pset NSCameraUsageDescription string "Η εφαρμογή χρησιμοποιεί την κάμερα μόνο όταν βγάζεις φωτογραφία μέσα σε αυτήν. / The app uses the camera only when you take a photo in it."

# Push ειδοποιήσεις: το AppDelegate δίνει το token της συσκευής στο plugin, και το entitlement aps-environment
# (το provisioning profile biozeus_app_store πρέπει να έχει το Push Notifications του App ID).
# Push notifications: hand the device token to the plugin, and sign with the aps-environment entitlement.
AD=$APP/AppDelegate.swift
if ! grep -q capacitorDidRegisterForRemoteNotifications "$AD"; then
  perl -0pi -e 's/(class AppDelegate: UIResponder, UIApplicationDelegate \{\n)/$1\n    func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {\n        NotificationCenter.default.post(name: .capacitorDidRegisterForRemoteNotifications, object: deviceToken)\n    }\n\n    func application(_ application: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: Error) {\n        NotificationCenter.default.post(name: .capacitorDidFailToRegisterForRemoteNotifications, object: error)\n    }\n/' "$AD"
  grep -q capacitorDidRegisterForRemoteNotifications "$AD" || { echo "AppDelegate: push code not added"; exit 1; }
fi
cat > "$APP/App.entitlements" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>aps-environment</key>
	<string>production</string>
</dict>
</plist>
PLIST
grep -q CODE_SIGN_ENTITLEMENTS "$PBX" || perl -pi -e 's/^(\s*)INFOPLIST_FILE = App\/Info.plist;/$1CODE_SIGN_ENTITLEMENTS = App\/App.entitlements;\n$1INFOPLIST_FILE = App\/Info.plist;/g' "$PBX"
grep -q CODE_SIGN_ENTITLEMENTS "$PBX" || { echo "pbxproj: entitlements not set"; exit 1; }

echo "iOS project ready: $NAME $VERSION ($BUILD)"
