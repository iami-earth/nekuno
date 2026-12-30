#!/usr/bin/env bash
# Builds dist/Nekuno.apk without the Android SDK.
# Needs: node, JDK 17+, python3 with Pillow, and three paths (defaults below):
#   ANDROID_JAR  platform jar, API 35     D8_JAR  Google's D8/R8 jar     APKSIG  compiled classes of AOSP apksig
# With Android Studio installed, point ANDROID_JAR at platforms/android-35/android.jar and D8_JAR at build-tools/<v>/lib/d8.jar.
set -euo pipefail; cd "$(dirname "$0")"
ANDROID_JAR=${ANDROID_JAR:-/opt/android-sdk/platforms/android-35/android.jar}; D8_LIB=${D8_LIB:-/opt/android-sdk/platforms/android-35/android.jar}; D8_JAR=${D8_JAR:-/opt/android-sdk/build-tools/35.0.0/lib/d8.jar}; APKSIG=${APKSIG:-/opt/android-sdk/build-tools/35.0.0/lib/apksigner.jar}
B=build; rm -rf $B; mkdir -p $B/gen $B/classes $B/dex $B/sign dist
[ -d node_modules ] || npm install --no-audit --no-fund
node tools/names.mjs; node tools/bank.mjs; node tools/bundle.mjs www; [ -f www/licenses.txt ] || node tools/licenses.mjs; python3 tools/pack.py res $B/gen
javac --release 8 -Xlint:-options -nowarn -cp "$ANDROID_JAR" -d $B/classes $(find native/java $B/gen -name '*.java') 2>&1 | grep -v -E '^Note' || true
python3 tools/strip.py $B/classes; java -cp "$D8_JAR" com.android.tools.r8.D8 --release --min-api 26 --lib "$D8_LIB" --output $B/dex $(find $B/classes -name '*.class')
python3 tools/pack.py apk $B/dex/classes.dex $B/unsigned.apk
if [ ! -f signing/nekuno.p12 ]; then mkdir -p signing; python3 -c "import secrets;print(secrets.token_urlsafe(24),end='')" > signing/password.txt; keytool -genkeypair -keystore signing/nekuno.p12 -storetype PKCS12 -storepass "$(cat signing/password.txt)" -alias nekuno -keyalg RSA -keysize 4096 -validity 11000 -dname "CN=Nekuno" 2>/dev/null; fi
javac -cp "$APKSIG" -d $B/sign tools/Sign.java; java -cp "$APKSIG:$B/sign" Sign sign $B/unsigned.apk dist/Nekuno.apk signing/nekuno.p12 "$(cat signing/password.txt)" nekuno; java -cp "$APKSIG:$B/sign" Sign verify dist/Nekuno.apk; ls -la dist/Nekuno.apk
node tools/web.mjs; cp dist/Nekuno.apk dist/site/
