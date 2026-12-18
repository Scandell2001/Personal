#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"; SDK="${ANDROID_HOME:?falta ANDROID_HOME}"
SALIDA=app.apk
if [ -z "${LLAVE_B64:-}" ]; then echo "AVISO: faltan los secretos; compilación de prueba con llave temporal (no se publica el APK)"; SALIDA=prueba.apk; LLAVE_CLAVE=temporal; export LLAVE_CLAVE; fi
BT=$(ls -d "$SDK"/build-tools/*[0-9] | sort -V | tail -1)
PL=$(ls -d "$SDK"/platforms/android-3[4-9] | sort -V | tail -1)/android.jar
echo "Herramientas: $BT  Plataforma: $PL"; rm -rf out; mkdir -p out/gen out/clases
trap 'rm -f out/llave.p12' EXIT
if [ "$SALIDA" = app.apk ]; then printf '%s' "$LLAVE_B64" | base64 -d > out/llave.p12; else keytool -genkeypair -keystore out/llave.p12 -storetype PKCS12 -alias k -keyalg RSA -keysize 2048 -validity 100 -dname CN=prueba -storepass temporal -keypass temporal; fi
"$BT/aapt2" compile --dir res -o out/res.zip
"$BT/aapt2" link -I "$PL" --manifest AndroidManifest.xml --java out/gen --custom-package app.web --min-sdk-version 24 --target-sdk-version 34 --version-code "${1:-1}" --version-name "1.${1:-1}" -o out/base.apk out/res.zip
javac -nowarn -encoding UTF-8 -source 8 -target 8 -bootclasspath "$PL:$BT/core-lambda-stubs.jar" -d out/clases $(find src out/gen -name '*.java')
"$BT/d8" --release --min-api 24 --lib "$PL" --output out $(find out/clases -name '*.class')
(cd out && zip -q base.apk classes.dex); "$BT/zipalign" -f 4 out/base.apk out/alineado.apk
"$BT/apksigner" sign --ks out/llave.p12 --ks-pass env:LLAVE_CLAVE --out out/$SALIDA out/alineado.apk
"$BT/apksigner" verify --print-certs out/$SALIDA
"$BT/aapt2" dump badging out/$SALIDA | grep -E "package|targetSdk|launchable|permission"; ls -l out/$SALIDA
