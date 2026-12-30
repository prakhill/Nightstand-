package in.prateek.nightstand;

import android.app.*;
import android.app.job.*;
import android.content.*;
import android.net.Uri;
import android.os.*;
import android.webkit.*;
import java.io.*;
import java.util.*;
import org.json.*;

/** Work while nobody is looking: today's news with its spoken briefing before 6 in the morning, and a word about big news every two hours.
    The open app does it itself; when it is closed, a small page without a window (quiet.html) does. */
public class Worker extends JobService {
  static final int EVERY = 41, NOW = 42; static final long LIMIT = 100000;
  static volatile Worker busy;
  final Handler main = new Handler(Looper.getMainLooper()); JobParameters job; WebView web; final Runnable late = this::finish;

  /** The alarm shortly before six: it plans the next one and starts the work at once. */
  public static class Bell extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent i) {
      plan(c);
      JobInfo.Builder b = new JobInfo.Builder(NOW, new ComponentName(c, Worker.class)).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY); PersistableBundle x = new PersistableBundle(); x.putBoolean("morning", true); b.setExtras(x);
      if (Build.VERSION.SDK_INT >= 31) b.setExpedited(true);
      try { c.getSystemService(JobScheduler.class).schedule(b.build()); } catch (RuntimeException e) { /* the two-hourly round does it */ }
    }
  }
  static void plan(Context c) {
    try {
      JobScheduler s = c.getSystemService(JobScheduler.class);
      if (s.getPendingJob(EVERY) == null) s.schedule(new JobInfo.Builder(EVERY, new ComponentName(c, Worker.class)).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPeriodic(2 * 3600000L).setPersisted(true).build());
      Calendar t = Calendar.getInstance(); t.set(Calendar.HOUR_OF_DAY, 5); t.set(Calendar.MINUTE, 45); t.set(Calendar.SECOND, 0); if (t.getTimeInMillis() <= System.currentTimeMillis() + 60000) t.add(Calendar.DATE, 1);
      AlarmManager m = c.getSystemService(AlarmManager.class); PendingIntent bell = PendingIntent.getBroadcast(c, 5, new Intent(c, Bell.class), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
      if (Build.VERSION.SDK_INT < 31 || m.canScheduleExactAlarms()) m.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t.getTimeInMillis(), bell); // else Android may let it ring an hour late
      else m.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t.getTimeInMillis(), bell);
    } catch (RuntimeException e) { android.util.Log.w("Nightstand", "no plan: " + e.getClass().getSimpleName()); }
  }

  @Override public boolean onStartJob(JobParameters p) {
    if (busy != null) { if (p.getJobId() != NOW) return false; busy.finish(); } // the morning goes first
    busy = this; job = p; no = ++count; main.postDelayed(late, LIMIT); main.post(go); return true;
  }
  static int count; int no; final Runnable go = this::work;
  void work() {
    if (job == null) return; boolean morning = job.getExtras().getBoolean("morning", false); MainActivity a = MainActivity.active;
    if (a != null && !a.isDestroyed()) { if (!a.ready) main.postDelayed(go, 2000); else a.js("window.__quiet?window.__quiet(" + morning + "," + no + "):Native.quietDone(" + no + ")"); return; }
    try {
      web = new WebView(getApplicationContext()); WebSettings s = web.getSettings();
      s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW); s.setGeolocationEnabled(false); s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setAllowFileAccess(false); s.setAllowContentAccess(false); s.setBlockNetworkImage(true);
      final String ua = String.valueOf(s.getUserAgentString()).replace("; wv", "");
      web.addJavascriptInterface(new Hand(no), "Quiet");
      web.setWebViewClient(new WebViewClient() {
        @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return MainActivity.HOST.equals(r.getUrl().getHost()) ? serve(r.getUrl(), ua) : null; }
        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return true; }
        @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { if (v == web) finish(); return true; }
      });
      web.loadUrl("https://" + MainActivity.HOST + "/quiet.html" + (morning ? "?morning" : ""));
    } catch (RuntimeException e) { finish(); } // no web view just now (it is being updated)
  }
  /** Android wants its time back: the next round does the rest. */
  @Override public boolean onStopJob(JobParameters p) { if (job == null || job.getJobId() != p.getJobId()) return false; job = null; finish(); return p.getJobId() == NOW; }
  /** The app opened while the page without a window was at work, or closed while it was doing the work itself: the other one goes on. */
  static void appCame() { Worker w = busy; if (w != null && w.web != null) { w.drop(); w.no = ++count; w.main.post(w.go); } }
  static void appGone() { Worker w = busy; if (w != null && w.web == null) { w.no = ++count; w.main.removeCallbacks(w.go); w.main.post(w.go); } }
  void done(int n) { if (n == no) finish(); } // not a late word from an earlier round
  void drop() { WebView w = web; web = null; if (w != null) { w.stopLoading(); w.destroy(); } }
  void finish() { main.removeCallbacks(late); main.removeCallbacks(go); if (busy == this) busy = null; drop(); JobParameters p = job; job = null; if (p != null) jobFinished(p, false); }
  @Override public void onDestroy() { job = null; finish(); super.onDestroy(); }

  WebResourceResponse serve(Uri u, String ua) {
    String p = String.valueOf(u.getPath());
    try {
      if (p.equals("/_web")) return MainActivity.page(getApplicationContext(), ua, u.getQueryParameter("u"), 6000000);
      String t = p.endsWith(".html") ? "text/html" : p.endsWith(".js") ? "text/javascript" : p.endsWith(".json") ? "application/json" : "text/plain";
      return new WebResourceResponse(t, "utf-8", getAssets().open("www" + p));
    } catch (Exception | OutOfMemoryError e) { return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", new HashMap<>(), new ByteArrayInputStream(new byte[0])); }
  }
  class Hand {
    final int n; Hand(int n) { this.n = n; }
    @JavascriptInterface public void headlines(String json) { Widgets.headlines(Worker.this, json); }
    @JavascriptInterface public void tell(String json) { Worker.tell(Worker.this, json); }
    @JavascriptInterface public void done() { main.post(() -> Worker.this.done(n)); }
  }

  static boolean mayTell(Context c) { return c.getSystemService(NotificationManager.class).areNotificationsEnabled(); }
  /** A notification: { kind: news | morning, id, title, text, open }. A tap opens the app at that place. */
  static void tell(Context c, String json) {
    try {
      JSONObject o = new JSONObject(json); boolean news = "news".equals(o.optString("kind")); String ch = news ? "bignews" : "morning"; NotificationManager m = c.getSystemService(NotificationManager.class);
      if (!mayTell(c)) return;
      NotificationChannel n = new NotificationChannel(ch, news ? "Big news on your watchlist" : "Morning briefing is ready", NotificationManager.IMPORTANCE_DEFAULT); if (!news) { n.setSound(null, null); n.enableVibration(false); } m.createNotificationChannel(n);
      int id = 1000 + (o.optString("id").hashCode() & 0xffff); String text = o.optString("text"), open = o.optString("open"), title = o.optString("title"); if (Build.VERSION.SDK_INT >= 31 && Widgets.hidden(c)) { title = news ? "Big news on your watchlist" : "Your briefing is ready"; text = "Unlock Nightstand to see it."; } final String say = text; if (open.length() > 300) return;
      Intent go = new Intent(c, MainActivity.class).setAction("open." + open).putExtra("open", open).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
      m.notify(id, new Notification.Builder(c, ch).setSmallIcon(R.drawable.ic_news).setContentTitle(title).setContentText(say).setStyle(new Notification.BigTextStyle().bigText(say)).setAutoCancel(true).setShowWhen(true)
        .setVisibility(Notification.VISIBILITY_PRIVATE).setContentIntent(PendingIntent.getActivity(c, id, go, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE)).build());
    } catch (JSONException | RuntimeException e) { android.util.Log.w("Nightstand", "no notification: " + e.getClass().getSimpleName()); }
  }
}
