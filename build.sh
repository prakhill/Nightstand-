#!/usr/bin/env bash
# Builds a signed APK with the Android SDK tools alone (no Gradle).
set -euo pipefail
SDK="${ANDROID_HOME:?set ANDROID_HOME}"; BT=$(ls -d "$SDK"/build-tools/*[0-9] | sort -V | tail -1); PLAT="$SDK/platforms/android-35/android.jar"
[ -f "$PLAT" ] || yes | "$SDK/cmdline-tools/latest/bin/sdkmanager" "platforms;android-35" >/dev/null
CODE="${1:-1}"; rm -rf out; mkdir -p out/classes out/dex
"$BT/aapt2" compile --dir res -o out/res.zip
"$BT/aapt2" link out/res.zip -I "$PLAT" --manifest AndroidManifest.xml -A assets --min-sdk-version 26 --target-sdk-version 35 --version-code "$CODE" --version-name "1.$CODE" -o out/base.apk
javac -nowarn -source 17 -target 17 -classpath "$PLAT" -d out/classes $(find src -name '*.java')
"$BT/d8" --release --min-api 26 --lib "$PLAT" --output out/dex $(find out/classes -name '*.class')
(cd out/dex && zip -q ../base.apk classes.dex)
"$BT/zipalign" -f 4 out/base.apk out/aligned.apk
"$BT/apksigner" sign --ks "$SIGNING_FILE" --ks-pass env:SIGNING_PASSWORD --out out/Nightstand.apk out/aligned.apk
"$BT/apksigner" verify --print-certs out/Nightstand.apk
