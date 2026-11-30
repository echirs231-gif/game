#!/usr/bin/env bash
# Собирает android/build/espanol.apk из веб-версии (../espanol) без Gradle.
# Нужно: JDK 17+, Android SDK с platforms;android-35 и build-tools;35.0.0.
set -euo pipefail
cd "$(dirname "$0")"

SDK="${ANDROID_HOME:-/opt/android-sdk}"
BT="$SDK/build-tools/35.0.0"
JAR="$SDK/platforms/android-35/android.jar"
VERSION_CODE="${VERSION_CODE:-1}"
VERSION_NAME="${VERSION_NAME:-1.0}"
KEYSTORE="${KEYSTORE:-keystore/espanol.jks}"
KS_PASS="${KS_PASS:-espanol-app}"
OUT=build

rm -rf "$OUT"
mkdir -p "$OUT/assets/www" "$OUT/classes" "$OUT/dex" "$OUT/gen"

# Веб-часть приложения кладём внутрь APK.
cp -r ../espanol/index.html ../espanol/css ../espanol/js ../espanol/fonts ../espanol/icons "$OUT/assets/www/"

"$BT/aapt2" compile --dir res -o "$OUT/res.zip"
"$BT/aapt2" link -o "$OUT/unsigned.apk" -I "$JAR" \
  --manifest AndroidManifest.xml -A "$OUT/assets" --java "$OUT/gen" \
  --min-sdk-version 24 --target-sdk-version 35 \
  --version-code "$VERSION_CODE" --version-name "$VERSION_NAME" \
  "$OUT/res.zip"

javac -nowarn -Xlint:-options -source 8 -target 8 -bootclasspath "$JAR" -classpath "$JAR" \
  -d "$OUT/classes" $(find src "$OUT/gen" -name '*.java')
"$BT/d8" --release --lib "$JAR" --min-api 24 --output "$OUT/dex" $(find "$OUT/classes" -name '*.class')
(cd "$OUT/dex" && zip -q ../unsigned.apk classes.dex)

"$BT/zipalign" -f -p 4 "$OUT/unsigned.apk" "$OUT/aligned.apk"

# Ключ подписи. Обновления ставятся поверх только с тем же ключом — храни его.
if [ ! -f "$KEYSTORE" ]; then
  mkdir -p "$(dirname "$KEYSTORE")"
  keytool -genkeypair -keystore "$KEYSTORE" -storepass "$KS_PASS" -keypass "$KS_PASS" \
    -alias espanol -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Espanol" >/dev/null
fi
"$BT/apksigner" sign --ks "$KEYSTORE" --ks-pass "pass:$KS_PASS" --out "$OUT/espanol.apk" "$OUT/aligned.apk"
"$BT/apksigner" verify "$OUT/espanol.apk"
echo "Готово: $(pwd)/$OUT/espanol.apk"
