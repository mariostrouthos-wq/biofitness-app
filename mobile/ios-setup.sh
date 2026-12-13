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

echo "iOS project ready: $NAME $VERSION ($BUILD)"
