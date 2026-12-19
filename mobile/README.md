# App Android (Capacitor)

APK que abre la web de producción (`https://app-production-cbeb60da.up.railway.app`) dentro de una app
nativa. Toda la funcionalidad es la de la web, y cada deploy de la web llega a la app sin reinstalar.
Lo que el WebView no hace solo lo resuelve el lado nativo:

- **Cámara y fotos**: permiso de cámara para "Tomar foto" (input `capture`) y la vista previa en vivo.
- **PDF y Excel**: la web los baja como `blob:`; `android/app/src/main/assets/native-shim.js` los pasa a
  `DownloadsPlugin.java`, que los guarda en Descargas y los abre.
- **Enlaces externos** (WhatsApp, correo, teléfono, otros sitios): se abren en su app.
- **Botón atrás**: vuelve a la pantalla anterior; en la primera, sale.
- Sin conexión muestra `www/offline.html`.

## Obtener el APK

GitHub Actions lo compila al cambiar `mobile/` en `main` (o a mano: Actions → Android APK → Run workflow)
y lo publica en **Releases** como `proyecto-usa-esp-1.0.N.apk`.

## Compilar en local

Requiere Node 24, JDK 21 y Android SDK (Android Studio).

```bash
cd mobile
npm ci
npx cap sync android
cd android && ./gradlew assembleDebug   # app/build/outputs/apk/debug/app-debug.apk
```

Cambiar la URL del servidor: `capacitor.config.json` → `server.url` (y la del botón de `www/offline.html`).

La firma es la clave de depuración `android/app/debug.keystore` (pública a propósito, para que cada APK
se instale encima del anterior). Para publicar en Google Play hace falta una clave de release propia,
guardada fuera del repo.
