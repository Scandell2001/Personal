package app.web;
import android.app.Activity;
import android.content.*;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.*;
import java.util.Arrays;

/** Abre la app del dueño a pantalla completa. Funciona sin internet gracias a su caché (sw.js). */
public class Principal extends Activity {
  static final String SITIO = "https://scandell2001.github.io";
  static final String INICIO = SITIO + "/Personal/";
  private WebView web;
  private ValueCallback<Uri[]> archivos;
  static volatile boolean visible = false;

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    web = new WebView(this); setContentView(web);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true);
    s.setAllowFileAccess(false); s.setAllowContentAccess(false);
    s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
    final Thread.UncaughtExceptionHandler antes = Thread.getDefaultUncaughtExceptionHandler();
    Thread.setDefaultUncaughtExceptionHandler((t, e) -> {
      try { java.io.StringWriter w = new java.io.StringWriter(); e.printStackTrace(new java.io.PrintWriter(w)); getSharedPreferences("avisos", 0).edit().putString("error", w.toString()).apply(); } catch (Throwable x) { }
      if (antes != null) antes.uncaughtException(t, e);
    });
    s.setCacheMode(WebSettings.LOAD_DEFAULT);
    web.addJavascriptInterface(new Puente(), "Nativo");
    web.setWebViewClient(new WebViewClient() {
      @Override public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest r) {
        if (nuestra(r.getUrl())) return false;
        fuera(r.getUrl()); return true;
      }
      @Override public void onPageFinished(WebView w, String url) { w.evaluateJavascript(SHIM, null); }
      @Override public void onReceivedError(WebView w, WebResourceRequest r, WebResourceError e) { if (r.isForMainFrame()) sinRed(); }
      @Override public boolean onRenderProcessGone(WebView w, RenderProcessGoneDetail d) { recreate(); return true; }
    });
    s.setSupportMultipleWindows(true); s.setJavaScriptCanOpenWindowsAutomatically(true);
    web.setWebChromeClient(new WebChromeClient() {
      /** window.open y enlaces con target=_blank: se abren fuera (WhatsApp, otras webs) o aquí si son de la tienda. */
      @Override public boolean onCreateWindow(WebView w, boolean dialog, boolean gesto, android.os.Message m) {
        final WebView t = new WebView(Principal.this);
        t.setWebViewClient(new WebViewClient() {
          private void ir(Uri u) { if (nuestra(u)) web.loadUrl(u.toString()); else fuera(u); t.destroy(); }
          @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { ir(r.getUrl()); return true; }
          @Override public void onPageStarted(WebView v, String url, android.graphics.Bitmap b) { if (url != null && !"about:blank".equals(url)) ir(Uri.parse(url)); }
        });
        ((WebView.WebViewTransport) m.obj).setWebView(t); m.sendToTarget();
        return true;
      }
      @Override public boolean onShowFileChooser(WebView w, ValueCallback<Uri[]> cb, FileChooserParams p) {
        if (archivos != null) archivos.onReceiveValue(null);
        archivos = cb;
        try { startActivityForResult(p.createIntent(), 7); }
        catch (ActivityNotFoundException x) { archivos = null; return false; }
        return true;
      }
    });
    web.loadUrl(destino(getIntent()));
  }
  private String destino(Intent i) {
    String ir = i == null ? null : i.getStringExtra("ir"), n = i == null ? null : i.getStringExtra("n");
    return INICIO + (n != null && n.matches("[A-Za-z0-9:._,-]{1,120}") ? "?n=" + Uri.encode(n) : "") + (ir != null && ir.matches("#[a-z]+") ? ir : "");
  }
  @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); setIntent(i); if (web != null) web.loadUrl(destino(i)); }
  @Override public void onRequestPermissionsResult(int q, String[] p, int[] r) {
    if (q == 9) { Revisa.poner(this, r.length > 0 && r[0] == android.content.pm.PackageManager.PERMISSION_GRANTED); }
  }
  @Override protected void onActivityResult(int q, int r, Intent d) {
    if (q == 7 && archivos != null) { archivos.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(r, d)); archivos = null; }
    else super.onActivityResult(q, r, d);
  }
  private static boolean nuestra(Uri u) { return "https".equals(u.getScheme()) && Uri.parse(SITIO).getHost().equals(u.getHost()) && String.valueOf(u.getPath()).startsWith("/Personal"); }
  /** Llamadas, SMS, WhatsApp y otras webs se abren en su propia app. */
  private void fuera(Uri u) {
    String e = String.valueOf(u.getScheme());
    if (!Arrays.asList("tel", "sms", "smsto", "mailto", "https", "whatsapp").contains(e)) return;
    try { startActivity(new Intent("tel".equals(e) ? Intent.ACTION_DIAL : ("https".equals(e) || "whatsapp".equals(e)) ? Intent.ACTION_VIEW : Intent.ACTION_SENDTO, u)); }
    catch (ActivityNotFoundException x) { }
  }
  private void sinRed() {
    web.loadDataWithBaseURL(null, "<meta name=viewport content='width=device-width'><body style='font:18px sans-serif;padding:24px'><h2>No hay internet</h2><p>Revisa la conexión.</p><button onclick='Nativo.recarga()' style='font-size:20px;width:100%;padding:18px'>Intentar otra vez</button>", "text/html", "utf-8", null);
  }
  @Override public void onBackPressed() { if (web.canGoBack()) web.goBack(); else moveTaskToBack(true); }
  @Override protected void onResume() { super.onResume(); visible = true; Revisa.asegurar(this); web.onResume(); }
  @Override protected void onPause() { visible = false; web.onPause(); super.onPause(); }
  @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }

  /** Hace que "compartir" y "descargar" de la web funcionen dentro de la app. */
  static final String SHIM = "(function(){if(window.__nat)return;window.__nat=1;"
    + "var b64=function(b){return new Promise(function(r){var f=new FileReader();f.onload=function(){r(String(f.result).split(',')[1]||'')};f.readAsDataURL(b)})};"
    + "navigator.canShare=function(d){return !!(d&&d.files&&d.files.length)};"
    + "navigator.share=function(d){d=d||{};if(d.files&&d.files.length){var f=d.files[0];return b64(f).then(function(x){Nativo.compartir(f.name||'archivo',f.type||'application/octet-stream',x,d.text||d.title||'')})}"
    + "Nativo.texto((d.text||'')+(d.url?' '+d.url:''));return Promise.resolve()};"
    + "var o=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){var a=this;"
    + "if(a.download&&String(a.href).indexOf('blob:')===0){fetch(a.href).then(function(r){return r.blob()}).then(function(b){return b64(b).then(function(x){Nativo.compartir(a.download,b.type||'application/octet-stream',x,'')})});return}"
    + "return o.call(a)}})();";

  /** Funciones que la web puede llamar como Nativo.algo(). */
  final class Puente {
    @JavascriptInterface public int version() { return 1; }
    @JavascriptInterface public void compartir(String nombre, String tipo, String b64, String texto) {
      try {
        String n = new java.io.File(nombre == null || nombre.isEmpty() ? "archivo" : nombre).getName().replaceAll("[^\\p{L}\\p{N} ._-]", "_");
        java.io.File f = new java.io.File(Archivos.carpeta(Principal.this), n);
        java.io.FileOutputStream o = new java.io.FileOutputStream(f);
        o.write(android.util.Base64.decode(b64, android.util.Base64.DEFAULT)); o.close();
        final Intent i = new Intent(Intent.ACTION_SEND);
        i.setType(tipo == null || tipo.isEmpty() ? "application/octet-stream" : tipo);
        i.putExtra(Intent.EXTRA_STREAM, Uri.parse("content://cu.scandellstore.dueno.archivos/" + Uri.encode(n)));
        if (texto != null && !texto.isEmpty()) i.putExtra(Intent.EXTRA_TEXT, texto);
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        runOnUiThread(() -> startActivity(Intent.createChooser(i, n)));
      } catch (Exception e) { runOnUiThread(() -> android.widget.Toast.makeText(Principal.this, "No se pudo preparar el archivo", android.widget.Toast.LENGTH_LONG).show()); }
    }
    @JavascriptInterface public void texto(String t) {
      final Intent i = new Intent(Intent.ACTION_SEND); i.setType("text/plain"); i.putExtra(Intent.EXTRA_TEXT, t == null ? "" : t);
      runOnUiThread(() -> startActivity(Intent.createChooser(i, "Compartir")));
    }
    /** "si": avisos activos; "permiso": los quiere pero Android no los deja; "no": apagados. */
    @JavascriptInterface public String estado() {
      if (!Revisa.activo(Principal.this)) return "no";
      if (android.os.Build.VERSION.SDK_INT >= 33 && checkSelfPermission("android.permission.POST_NOTIFICATIONS") != android.content.pm.PackageManager.PERMISSION_GRANTED) return "permiso";
      return "si";
    }
    @JavascriptInterface public void activar() { runOnUiThread(() -> {
      if (android.os.Build.VERSION.SDK_INT >= 33 && checkSelfPermission("android.permission.POST_NOTIFICATIONS") != android.content.pm.PackageManager.PERMISSION_GRANTED) requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, 9);
      else Revisa.poner(Principal.this, true);
    }); }
    @JavascriptInterface public String ultima() { return Revisa.resumen(Principal.this); }
    @JavascriptInterface public void aviso(String titulo, String texto) {
      if (!Revisa.activo(Principal.this)) return;
      if (android.os.Build.VERSION.SDK_INT >= 33 && checkSelfPermission("android.permission.POST_NOTIFICATIONS") != android.content.pm.PackageManager.PERMISSION_GRANTED) return;
      Revisa.mostrar(Principal.this, "", (titulo == null ? "" : titulo) + (texto != null && !texto.isEmpty() ? "\n" + texto : ""));
    }
    @JavascriptInterface public void probar() { Revisa.mostrar(Principal.this, "", "Prueba de aviso: si ves esto y suena, las notificaciones funcionan ✔"); }
    @JavascriptInterface public void revisarYa() { Revisa.ahora(Principal.this); }
    @JavascriptInterface public void apagar() { Revisa.poner(Principal.this, false); }
    @JavascriptInterface public void bateria() { runOnUiThread(() -> { try { startActivity(new Intent(android.provider.Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)); } catch (Exception x) { } }); }
    @JavascriptInterface public void recarga() { runOnUiThread(() -> web.loadUrl(INICIO)); }
  }
}
