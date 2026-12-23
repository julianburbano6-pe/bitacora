package co.mirumbo.app;

import android.Manifest;
import android.app.Activity;
import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.ActivityNotFoundException;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;

public class MainActivity extends Activity {
    static final String HOST = "appassets.androidplatform.net";
    static final String CANAL = "recordatorios";
    private WebView web;
    private ValueCallback<Uri[]> archivoCallback;
    private static final int PEDIR_ARCHIVO = 41;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        crearCanal(this);
        web = new WebView(this);
        setContentView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        s.setMediaPlaybackRequiresUserGesture(true);
        s.setTextZoom(100);
        web.setBackgroundColor(0xFF211710);
        web.addJavascriptInterface(new Puente(), "MiRumboAndroid");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest req) {
                Uri u = req.getUrl();
                if (!HOST.equals(u.getHost())) return null;
                String p = u.getPath();
                if (p == null || p.equals("/") || p.isEmpty()) p = "/index.html";
                try {
                    InputStream in = getAssets().open("www" + p);
                    WebResourceResponse r = new WebResourceResponse(mime(p), "UTF-8", in);
                    return r;
                } catch (Exception e) {
                    return new WebResourceResponse("text/plain", "UTF-8", 404, "No encontrado", null, null);
                }
            }
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
                Uri u = req.getUrl();
                if (HOST.equals(u.getHost())) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception e) { /* nada */ }
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams params) {
                if (archivoCallback != null) archivoCallback.onReceiveValue(null);
                archivoCallback = cb;
                Intent i = new Intent(Intent.ACTION_GET_CONTENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("*/*");
                try { startActivityForResult(Intent.createChooser(i, "Elegir archivo"), PEDIR_ARCHIVO); }
                catch (ActivityNotFoundException e) { archivoCallback = null; return false; }
                return true;
            }
        });
        if (b != null) web.restoreState(b); else web.loadUrl("https://" + HOST + "/index.html");
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 7);
    }

    @Override protected void onSaveInstanceState(Bundle o) { super.onSaveInstanceState(o); web.saveState(o); }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        if (req == PEDIR_ARCHIVO && archivoCallback != null) {
            Uri[] r = null;
            if (res == RESULT_OK && data != null && data.getData() != null) r = new Uri[]{data.getData()};
            archivoCallback.onReceiveValue(r);
            archivoCallback = null;
            return;
        }
        super.onActivityResult(req, res, data);
    }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript("(function(){var m=document.getElementById('modal');if(m&&!m.hidden){Modal.close();return 'c';}if(location.hash&&location.hash!=='#/'&&location.hash!==''){history.back();return 'b';}return 'x';})()", v -> {
            if (v != null && v.contains("x")) MainActivity.super.onBackPressed();
        });
    }

    static String mime(String p) {
        p = p.toLowerCase();
        if (p.endsWith(".html")) return "text/html";
        if (p.endsWith(".js")) return "application/javascript";
        if (p.endsWith(".css")) return "text/css";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".json") || p.endsWith(".webmanifest")) return "application/json";
        if (p.endsWith(".svg")) return "image/svg+xml";
        return "application/octet-stream";
    }

    static void crearCanal(Context c) {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel(CANAL, "Recordatorios", NotificationManager.IMPORTANCE_HIGH);
            ch.setDescription("Hábitos, tareas, compromisos y cierre del día");
            ch.enableVibration(true);
            ((NotificationManager) c.getSystemService(NOTIFICATION_SERVICE)).createNotificationChannel(ch);
        }
    }

    /** Programa los recordatorios guardados (también se usa al reiniciar el teléfono). */
    static void programar(Context c, String json) {
        AlarmManager am = (AlarmManager) c.getSystemService(ALARM_SERVICE);
        SharedPreferences sp = c.getSharedPreferences("alarmas", MODE_PRIVATE);
        int antes = sp.getInt("n", 0);
        for (int i = 0; i < antes; i++) {
            PendingIntent pi = PendingIntent.getBroadcast(c, 1000 + i, new Intent(c, Recordatorio.class), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_NO_CREATE);
            if (pi != null) { am.cancel(pi); pi.cancel(); }
        }
        int n = 0;
        try {
            JSONArray arr = new JSONArray(json);
            long ahora = System.currentTimeMillis();
            for (int i = 0; i < arr.length() && n < 60; i++) {
                JSONObject o = arr.getJSONObject(i);
                long t = o.getLong("t");
                if (t <= ahora) continue;
                Intent it = new Intent(c, Recordatorio.class);
                it.putExtra("texto", o.optString("x", "Mi Rumbo"));
                it.putExtra("id", 1000 + n);
                PendingIntent pi = PendingIntent.getBroadcast(c, 1000 + n, it, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t, pi);
                n++;
            }
        } catch (Exception e) { /* datos inválidos */ }
        sp.edit().putInt("n", n).putString("json", json).apply();
    }

    class Puente {
        @JavascriptInterface public boolean esApp() { return true; }

        @JavascriptInterface
        public String guardarArchivo(String nombre, String b64, String mime) {
            try {
                byte[] datos = Base64.decode(b64, Base64.DEFAULT);
                Uri uri = escribirDescargas(nombre, datos, mime);
                return uri != null ? "ok" : "error";
            } catch (Exception e) { return "error: " + e.getMessage(); }
        }

        @JavascriptInterface
        public String compartirArchivo(String nombre, String b64, String mime) {
            try {
                byte[] datos = Base64.decode(b64, Base64.DEFAULT);
                Uri uri = escribirDescargas(nombre, datos, mime);
                if (uri == null) return "error";
                Intent i = new Intent(Intent.ACTION_SEND);
                i.setType(mime);
                i.putExtra(Intent.EXTRA_STREAM, uri);
                i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                runOnUiThread(() -> startActivity(Intent.createChooser(i, "Enviar " + nombre)));
                return "ok";
            } catch (Exception e) { return "error: " + e.getMessage(); }
        }

        @JavascriptInterface
        public void notificar(String texto) { Recordatorio.mostrar(MainActivity.this, texto, (int) (System.currentTimeMillis() % 100000)); }

        @JavascriptInterface
        public void programarRecordatorios(String json) { programar(MainActivity.this, json); }

        @JavascriptInterface
        public void vibrar() { /* el JS usa navigator.vibrate */ }
    }

    private Uri escribirDescargas(String nombre, byte[] datos, String mime) throws Exception {
        if (Build.VERSION.SDK_INT >= 29) {
            ContentValues cv = new ContentValues();
            cv.put(MediaStore.MediaColumns.DISPLAY_NAME, nombre);
            cv.put(MediaStore.MediaColumns.MIME_TYPE, mime);
            cv.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/MiRumbo");
            Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv);
            if (uri == null) return null;
            try (OutputStream os = getContentResolver().openOutputStream(uri)) { os.write(datos); }
            return uri;
        } else {
            if (checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED) {
                runOnUiThread(() -> requestPermissions(new String[]{Manifest.permission.WRITE_EXTERNAL_STORAGE}, 8));
                File dir = getExternalFilesDir(null);
                File f = new File(dir, nombre);
                try (FileOutputStream os = new FileOutputStream(f)) { os.write(datos); }
                return Uri.fromFile(f);
            }
            File dir = new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), "MiRumbo");
            dir.mkdirs();
            File f = new File(dir, nombre);
            try (FileOutputStream os = new FileOutputStream(f)) { os.write(datos); }
            return Uri.fromFile(f);
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) web.evaluateJavascript("window.alVolver&&window.alVolver()", null);
    }
}
