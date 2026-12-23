# APK de Mi Rumbo

App Android (WebView) que contiene la app web de `../metas/` y la sirve sin internet desde
`https://appassets.androidplatform.net/`. Agrega recordatorios con la app cerrada (AlarmManager),
guardado de archivos en Descargas/MiRumbo y selector de archivos para importar el Excel o restaurar copias.

Compilación (Android SDK: platforms;android-34 y build-tools;35.0.0):
1. Copiar `metas/*.{html,css,js,png,webmanifest}` (sin sw.js) a `assets/www/`.
2. `aapt2 compile --dir res -o res.zip` y `aapt2 link -I android.jar --manifest AndroidManifest.xml -A assets --java gen res.zip --min-sdk-version 24 --target-sdk-version 34 -o base.apk`.
3. `javac --release 8 -classpath android.jar` sobre `src` y `gen`; `d8 --min-api 24 --release`.
4. Agregar classes.dex al APK, `zipalign -p 4` y `apksigner sign` con la misma llave de siempre (para poder actualizar sin desinstalar).
