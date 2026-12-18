package app.web;
import android.app.*;
import android.app.job.*;
import android.content.*;
import android.os.*;
import android.webkit.*;

/** Cada pocos minutos abre la app sin pantalla, mira si hay novedades y las muestra como avisos del teléfono. */
public class Revisa extends JobService {
  static final int TAREA = 1, AHORA = 2;
  static final String CANAL = "avisos_dueno";
  private WebView web;
  private JobParameters pj;
  private int avisos = 0;
  private boolean hecho = false;
  private final Handler h = new Handler(Looper.getMainLooper());
  private final Runnable limite = () -> fin();

  static boolean activo(Context c) { return c.getSharedPreferences("avisos", 0).getBoolean("on", false); }
  static void poner(Context c, boolean on) {
    try {
      JobScheduler js = (JobScheduler) c.getSystemService(Context.JOB_SCHEDULER_SERVICE);
      if (on) programar(c); else js.cancel(TAREA);
      c.getSharedPreferences("avisos", 0).edit().putBoolean("on", on).apply();
    } catch (Throwable x) { falla(c, x); }
  }
  /** Guarda el motivo del fallo para enseñárselo al abrir la app, en vez de cerrarla. */
  static void falla(Context c, Throwable x) {
    try {
      java.io.StringWriter w = new java.io.StringWriter(); x.printStackTrace(new java.io.PrintWriter(w));
      c.getSharedPreferences("avisos", 0).edit().putBoolean("on", false).putString("error", w.toString()).apply();
    } catch (Throwable y) { }
  }
  /** Próxima revisión: entre 2 y 5 minutos, con internet; sobrevive a reinicios. */
  static void programar(Context c) {
    try { programar0(c); } catch (Throwable x) { falla(c, x); }
  }
  private static void programar0(Context c) {
    JobScheduler js = (JobScheduler) c.getSystemService(Context.JOB_SCHEDULER_SERVICE);
    js.schedule(new JobInfo.Builder(TAREA, new ComponentName(c, Revisa.class))
      .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setMinimumLatency(2 * 60000L).setOverrideDeadline(5 * 60000L).setPersisted(true).build());
  }
  static void asegurar(Context c) {
    try {
      if (!activo(c)) return;
      JobScheduler js = (JobScheduler) c.getSystemService(Context.JOB_SCHEDULER_SERVICE);
      if (js.getPendingJob(TAREA) == null) programar(c);
    } catch (Throwable x) { falla(c, x); }
  }

  /** Pide una revisión inmediata (para probar). */
  static void ahora(Context c) {
    try {
      JobScheduler js = (JobScheduler) c.getSystemService(Context.JOB_SCHEDULER_SERVICE);
      js.schedule(new JobInfo.Builder(AHORA, new ComponentName(c, Revisa.class)).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setOverrideDeadline(1000).build());
    } catch (Throwable x) { falla(c, x); }
  }
  static void anota(Context c, String k, String v) { try { c.getSharedPreferences("avisos", 0).edit().putString(k, v).apply(); } catch (Throwable x) { } }
  static String resumen(Context c) {
    android.content.SharedPreferences sp = c.getSharedPreferences("avisos", 0);
    long t = sp.getLong("ult", 0);
    if (t == 0) return "Todavía no ha hecho ninguna revisión.";
    long min = Math.max(0, (System.currentTimeMillis() - t) / 60000);
    return "Última revisión: hace " + min + " min. " + sp.getString("res", "");
  }

  @Override public boolean onStartJob(JobParameters p) {
    if (!activo(this) && p.getJobId() != AHORA) return false;
    if (Principal.visible) { anota(this, "res", "La app estaba abierta, no hizo falta."); getSharedPreferences("avisos", 0).edit().putLong("ult", System.currentTimeMillis()).apply(); if (p.getJobId() == TAREA) programar(this); return false; }
    avisos = 0; hecho = false; pj = p;
    getSharedPreferences("avisos", 0).edit().putLong("ult", System.currentTimeMillis()).putString("res", "Revisando…").apply();
    h.post(() -> { try { abrir(); } catch (Throwable x) { falla(this, x); fin(); } });
    h.postDelayed(limite, 45000);
    return true;
  }
  private void abrir() {
    web = new WebView(getApplicationContext());
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true);
    s.setAllowFileAccess(false); s.setAllowContentAccess(false);
    s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
    web.addJavascriptInterface(new Puente(), "Nativo");
    web.setWebViewClient(new WebViewClient() {
      @Override public void onReceivedError(WebView w, WebResourceRequest r, WebResourceError e) { if (r.isForMainFrame()) h.post(() -> fin()); }
    });
    web.loadUrl(Principal.INICIO + "?bg=1");
  }
  @Override public boolean onStopJob(JobParameters p) { pj = null; try { cerrar(); } catch (Throwable x) { } return false; }

  private void cerrar() {
    h.removeCallbacks(limite);
    if (web != null) { web.destroy(); web = null; }
  }
  /** Si la revisión falla varias veces seguidas (la web instalada quedó vieja o no responde), avisa una vez al día que hay que abrir y actualizar la app. */
  private void vigila() {
    android.content.SharedPreferences sp = getSharedPreferences("avisos", 0);
    if (hecho) { sp.edit().putInt("mal", 0).putLong("okTs", System.currentTimeMillis()).apply(); return; }
    int mal = sp.getInt("mal", 0) + 1;
    sp.edit().putInt("mal", mal).apply();
    long ahora = System.currentTimeMillis();
    if (mal >= 6 && ahora - sp.getLong("nagTs", 0) > 24L * 3600000L) {
      sp.edit().putLong("nagTs", ahora).apply();
      mostrar(this, "Actualiza la app", "Para seguir recibiendo avisos de tus pedidos, abre la app con internet y espera a que se actualice. Si hay una versión nueva, instálala.");
    }
  }
  private void fin() {
    if (pj == null) return;
    JobParameters p = pj; pj = null;
    try { cerrar(); } catch (Throwable x) { }
    vigila();
    anota(this, "res", avisos > 0 ? "Mostró " + avisos + " aviso(s)." : "Sin novedades.");
    jobFinished(p, false);
    if (activo(this)) programar(this);
  }

  final class Puente {
    @JavascriptInterface public int version() { return 2; }
    @JavascriptInterface public void recarga() { }
    @JavascriptInterface public void aviso(String titulo, String texto, String n) { avisos++; mostrar(Revisa.this, "", (titulo == null ? "" : titulo) + (texto != null && !texto.isEmpty() ? "\n" + texto : ""), n); }
    @JavascriptInterface public void aviso(String titulo, String texto) { avisos++; mostrar(Revisa.this, "", (titulo == null ? "" : titulo) + (texto != null && !texto.isEmpty() ? "\n" + texto : "")); }
    @JavascriptInterface public void listo() { hecho = true; h.post(() -> fin()); }
  }

  /** Logo de la tienda que te atiende (lo manda la app web); si no hay, el icono de la app. */
  static android.graphics.Bitmap grande(Context c) {
    try {
      String u = c.getSharedPreferences("avisos", 0).getString("marca_icono", "");
      if (u.startsWith("https://")) {
        java.io.File f = new java.io.File(c.getCacheDir(), "m" + Integer.toHexString(u.hashCode()) + ".png");
        if (!f.exists()) {
          java.net.HttpURLConnection k = (java.net.HttpURLConnection) new java.net.URL(u).openConnection();
          k.setConnectTimeout(5000); k.setReadTimeout(5000);
          if (k.getResponseCode() == 200) {
            java.io.InputStream in = k.getInputStream(); java.io.FileOutputStream o = new java.io.FileOutputStream(f);
            byte[] b = new byte[8192]; int n, t = 0;
            while ((n = in.read(b)) > 0 && t < 400000) { o.write(b, 0, n); t += n; }
            o.close(); in.close();
          }
        }
        if (f.exists()) { android.graphics.Bitmap m = android.graphics.BitmapFactory.decodeFile(f.getPath()); if (m != null) return m; f.delete(); }
      }
    } catch (Throwable x) { }
    try { return android.graphics.BitmapFactory.decodeResource(c.getResources(), R.mipmap.icono); } catch (Throwable x) { return null; }
  }

  static void mostrar(Context c, String titulo, String texto) { mostrar(c, titulo, texto, ""); }
  static void mostrar(Context c, String titulo, String texto, String n) {
    NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
    if (Build.VERSION.SDK_INT >= 26) nm.createNotificationChannel(new NotificationChannel(CANAL, "Avisos de tu negocio", NotificationManager.IMPORTANCE_HIGH));
    int rc = (int) (System.nanoTime() & 0x7fffffff);
    Intent abre = new Intent(c, Principal.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
    if (n != null && n.matches("[A-Za-z0-9:._,-]{1,120}")) abre.putExtra("n", n);
    PendingIntent pi = PendingIntent.getActivity(c, rc, abre, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    android.content.SharedPreferences sp = c.getSharedPreferences("avisos", 0);
    String nombre = sp.getString("marca_nombre", "");
    Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(c, CANAL) : new Notification.Builder(c);
    b.setSmallIcon(R.drawable.campana).setContentTitle(titulo == null || titulo.isEmpty() ? (nombre.isEmpty() ? "Panel Dueño" : nombre) : titulo)
      .setContentIntent(pi).setAutoCancel(true);
    android.graphics.Bitmap g = grande(c); if (g != null) b.setLargeIcon(g);
    String col = sp.getString("marca_color", "");
    if (col.matches("#[0-9a-fA-F]{6}")) { try { b.setColor(android.graphics.Color.parseColor(col)); } catch (Throwable x) { } }
    if (texto != null && !texto.isEmpty()) b.setContentText(texto).setStyle(new Notification.BigTextStyle().bigText(texto));
    nm.notify((int) (System.nanoTime() & 0x7fffffff), b.build());
  }
}
