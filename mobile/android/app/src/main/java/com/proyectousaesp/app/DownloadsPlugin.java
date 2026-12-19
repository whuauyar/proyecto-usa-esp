package com.proyectousaesp.app;

import android.content.ActivityNotFoundException;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.MimeTypeMap;
import android.webkit.WebView;
import android.widget.Toast;
import androidx.core.content.FileProvider;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import com.getcapacitor.JSObject;
import com.getcapacitor.Logger;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.WebViewListener;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Descargas dentro de la app.
 *
 * La web genera los PDF y Excel como blob: (fetch con el token Bearer) y los baja con
 * <a download>, algo que el WebView de Android no sabe hacer. Un script (assets/native-shim.js),
 * inyectado solo en el origen de la app, intercepta esos enlaces y llama a save(): el archivo
 * se guarda en Descargas y se abre con la app que el teléfono tenga para ese tipo.
 */
@CapacitorPlugin(name = "NativeDownloads")
public class DownloadsPlugin extends Plugin {

    private final ExecutorService io = Executors.newSingleThreadExecutor();

    @Override
    public void load() {
        final String script = readAsset("native-shim.js");
        if (script == null) return;
        final WebView webView = getBridge().getWebView();
        final Uri app = Uri.parse(getBridge().getAppUrl());
        final String origin = app.getScheme() + "://" + app.getAuthority();
        boolean atDocumentStart = false;
        if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
            try {
                WebViewCompat.addDocumentStartJavaScript(webView, script, Collections.singleton(origin));
                atDocumentStart = true;
            } catch (IllegalArgumentException ex) {
                Logger.warn("NativeDownloads", "document-start script rejected: " + ex.getMessage());
            }
        }
        if (!atDocumentStart) {
            // WebView antiguo: se inyecta al terminar de cargar cada página de la app
            getBridge().addWebViewListener(
                new WebViewListener() {
                    @Override
                    public void onPageLoaded(WebView view) {
                        Uri current = Uri.parse(String.valueOf(view.getUrl()));
                        if (origin.equals(current.getScheme() + "://" + current.getAuthority())) {
                            view.evaluateJavascript(script, null);
                        }
                    }
                }
            );
        }
    }

    /** save({ name, mime, data }) — data en base64. Devuelve { uri, name }. */
    @PluginMethod
    public void save(final PluginCall call) {
        final String data = call.getString("data");
        if (data == null || data.isEmpty()) {
            call.reject("No data");
            return;
        }
        final String mime = normalizeMime(call.getString("mime"));
        final String name = safeName(call.getString("name"), mime);
        io.execute(() -> {
            try {
                byte[] bytes = Base64.decode(data, Base64.DEFAULT);
                Uri uri = write(name, mime, bytes);
                getActivity().runOnUiThread(() -> {
                    Toast.makeText(getContext(), getContext().getString(R.string.download_saved, name), Toast.LENGTH_SHORT).show();
                    open(uri, mime);
                });
                JSObject ret = new JSObject();
                ret.put("uri", uri.toString());
                ret.put("name", name);
                call.resolve(ret);
            } catch (Exception ex) {
                Logger.error("NativeDownloads", "save failed", ex);
                getActivity().runOnUiThread(() ->
                    Toast.makeText(getContext(), R.string.download_failed, Toast.LENGTH_LONG).show()
                );
                call.reject("Could not save file", ex);
            }
        });
    }

    /** openExternal({ url }) — abre un enlace de otro sitio en el navegador o la app que corresponda. */
    @PluginMethod
    public void openExternal(PluginCall call) {
        String url = call.getString("url");
        if (url == null) {
            call.reject("No url");
            return;
        }
        Uri uri = Uri.parse(url);
        String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase();
        if (!scheme.equals("https") && !scheme.equals("http") && !scheme.equals("mailto") && !scheme.equals("tel") && !scheme.equals("whatsapp")) {
            call.reject("Scheme not allowed");
            return;
        }
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, uri);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (ActivityNotFoundException ex) {
            call.reject("No app can open this link");
        }
    }

    private Uri write(String name, String mime, byte[] bytes) throws IOException {
        ContentResolver resolver = getContext().getContentResolver();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            ContentValues values = new ContentValues();
            values.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
            values.put(MediaStore.MediaColumns.MIME_TYPE, mime);
            values.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
            values.put(MediaStore.MediaColumns.IS_PENDING, 1);
            Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
            if (uri == null) throw new IOException("MediaStore insert failed");
            try (OutputStream out = resolver.openOutputStream(uri)) {
                if (out == null) throw new IOException("No output stream");
                out.write(bytes);
            } catch (IOException ex) {
                resolver.delete(uri, null, null);
                throw ex;
            }
            values.clear();
            values.put(MediaStore.MediaColumns.IS_PENDING, 0);
            resolver.update(uri, values, null, null);
            return uri;
        }
        // Android 8-9: carpeta Descargas propia de la app (no pide permiso de almacenamiento)
        File dir = getContext().getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
        if (dir == null) dir = new File(getContext().getCacheDir(), "downloads");
        if (!dir.exists() && !dir.mkdirs()) throw new IOException("Cannot create " + dir);
        File file = uniqueFile(dir, name);
        try (FileOutputStream out = new FileOutputStream(file)) {
            out.write(bytes);
        }
        return FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", file);
    }

    private void open(Uri uri, String mime) {
        Intent view = new Intent(Intent.ACTION_VIEW);
        view.setDataAndType(uri, mime);
        view.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            getContext().startActivity(view);
        } catch (ActivityNotFoundException ex) {
            // Sin app para ese tipo: el archivo queda en Descargas
        }
    }

    private static File uniqueFile(File dir, String name) {
        File file = new File(dir, name);
        int dot = name.lastIndexOf('.');
        String base = dot > 0 ? name.substring(0, dot) : name;
        String ext = dot > 0 ? name.substring(dot) : "";
        for (int i = 1; file.exists(); i++) file = new File(dir, base + " (" + i + ")" + ext);
        return file;
    }

    private static String normalizeMime(String mime) {
        if (mime == null || mime.trim().isEmpty()) return "application/octet-stream";
        int semi = mime.indexOf(';');
        return (semi > 0 ? mime.substring(0, semi) : mime).trim().toLowerCase();
    }

    private static String safeName(String name, String mime) {
        String clean = name == null ? "" : name.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "_").trim();
        if (clean.isEmpty() || clean.startsWith(".")) clean = "file" + clean;
        if (clean.length() > 120) clean = clean.substring(clean.length() - 120);
        if (clean.lastIndexOf('.') <= 0) {
            String ext = MimeTypeMap.getSingleton().getExtensionFromMimeType(mime);
            if (ext != null) clean = clean + "." + ext;
        }
        return clean;
    }

    private String readAsset(String path) {
        try (InputStream in = getContext().getAssets().open(path)) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            return out.toString(StandardCharsets.UTF_8.name());
        } catch (IOException ex) {
            Logger.error("NativeDownloads", "missing asset " + path, ex);
            return null;
        }
    }
}
