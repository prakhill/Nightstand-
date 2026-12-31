package in.prateek.nightstand;

import android.app.Activity;
import android.app.Dialog;
import android.content.*;
import android.content.res.Configuration;
import android.database.Cursor;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.DocumentsContract;
import android.provider.DocumentsContract.Document;
import android.provider.OpenableColumns;
import android.provider.Settings;
import android.util.Base64;
import android.util.TypedValue;
import android.view.DisplayCutout;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.*;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;
import java.util.concurrent.*;
import org.json.*;

/** Shows the reader (assets/www) and gives it Android's file access: pick, read, rename and overwrite PDFs in Drive, OneDrive or device storage. */
public class MainActivity extends Activity {
  static final String HOST = "appassets.androidplatform.net", HOME = "https://" + HOST + "/index.html";
  static final int PICK = 1, TREE = 2, REQ_NOTIF = 4, VOICE = 5, SAVE = 6, OUT = 7;
  static final Object FILE = new Object(); // one reader or writer at a time, so a half-written PDF is never read
  static volatile MainActivity active;
  WebView web; android.widget.FrameLayout root;
  final ExecutorService io = Executors.newSingleThreadExecutor();
  final Map<String, File> parts = new ConcurrentHashMap<>();
  final Map<String, File> siteFiles = new ConcurrentHashMap<>();
  android.net.ConnectivityManager.NetworkCallback net;
  String goTo, voiceCb, saveCb, saveKey, outCb; final Map<String, String> outDirs = new ConcurrentHashMap<>(); String pickCb; final Deque<Uri> viewed = new ArrayDeque<>(); String link, ua = ""; String note, folder; boolean ready, darkBars, hidden;
  int cutT, cutR, cutB, cutL; Drive drive; Dialog siteDialog; WebView siteWeb;
  android.speech.tts.TextToSpeech tts; boolean ttsOk; String nextId, nextText; float nextRate;

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    active = this; Worker.appCame(); SyncService.pageChanged();
    if (Build.VERSION.SDK_INT >= 31 && Widgets.prefs(this).getBoolean("hide", false) != lockOn()) Widgets.hide(this, lockOn());
    int bg = getPreferences(MODE_PRIVATE).getInt("bg", Color.parseColor("#eceae4"));
    darkBars = getPreferences(MODE_PRIVATE).getBoolean("dark", false);
    web = new Page(this);
    web.setBackgroundColor(bg);
    root = new android.widget.FrameLayout(this); root.setBackgroundColor(bg); root.addView(web); setContentView(root);
    hideBars(); root.post(this::hideBars);
    root.setOnApplyWindowInsetsListener((v, in) -> { // full screen under the cutout; pad only for the keyboard and send cutout insets to CSS
      float d = Math.max(1f, getResources().getDisplayMetrics().density);
      if (Build.VERSION.SDK_INT >= 30) {
        android.graphics.Insets cut = in.getInsets(WindowInsets.Type.displayCutout());
        if (isInMultiWindowMode()) cut = android.graphics.Insets.max(cut, in.getInsets(WindowInsets.Type.systemBars())); // in a split screen Android keeps its bars, over the app
        android.graphics.Insets ime = in.getInsets(WindowInsets.Type.ime());
        cutT = Math.round(cut.top / d); cutR = Math.round(cut.right / d); cutB = Math.round(cut.bottom / d); cutL = Math.round(cut.left / d);
        v.setPadding(0, 0, 0, ime.bottom); sendInsets();
        if (ime.bottom == 0) v.post(this::hideBars);
        return WindowInsets.CONSUMED;
      }
      if (Build.VERSION.SDK_INT >= 28) {
        DisplayCutout dc = in.getDisplayCutout();
        if (dc != null) { cutT = Math.round(dc.getSafeInsetTop() / d); cutR = Math.round(dc.getSafeInsetRight() / d); cutB = Math.round(dc.getSafeInsetBottom() / d); cutL = Math.round(dc.getSafeInsetLeft() / d); sendInsets(); }
      }
      return v.onApplyWindowInsets(in);
    });
    if (Build.VERSION.SDK_INT >= 33) { // Android 13-17 predictive back gesture
      getOnBackInvokedDispatcher().registerOnBackInvokedCallback(android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::handleBack);
    }
    WebSettings s = web.getSettings();
    s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW); s.setGeolocationEnabled(false); s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setAllowFileAccess(false); s.setAllowContentAccess(false); s.setTextZoom(100); s.setMinimumFontSize(1); s.setMinimumLogicalFontSize(1); /* the see-through words over a table are as small as the print in it */ ua = String.valueOf(s.getUserAgentString()).replace("; wv", "");
    web.addJavascriptInterface(new Bridge(), "Native");
    web.setWebChromeClient(new WebChromeClient());
    web.setWebViewClient(new WebViewClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return HOST.equals(r.getUrl().getHost()) ? serve(r.getUrl()) : null; }
      @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { root.removeAllViews(); v.destroy(); recreate(); return true; } // out of memory: reload instead of crashing
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
        if (HOST.equals(r.getUrl().getHost())) return false;
        if ("https".equals(r.getUrl().getScheme())) try { startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl())); } catch (ActivityNotFoundException e) { /* no browser */ }
        return true;
      }
    });
    // Start loading the reader page before any non-essential setup (Drive prefs, network callback, tmp cleanup)
    drive = new Drive(this);
    hidePreview(); if (b == null) onNewIntent(getIntent()); // b: Android closed the app and brings it back with the intent it was first started with: that file or link was opened long ago
    web.loadUrl(HOME);
    io.execute(() -> { File[] old = getCacheDir().listFiles((d, n) -> n.endsWith(".tmp")); if (old != null) for (File f : old) f.delete(); });
    root.post(() -> {
      try { // tell the reader when the internet is back, so waiting changes go out
        ((android.net.ConnectivityManager) getSystemService(CONNECTIVITY_SERVICE)).registerDefaultNetworkCallback(net = new android.net.ConnectivityManager.NetworkCallback() { @Override public void onAvailable(android.net.Network n) { js("window.__online&&__online()"); } });
      } catch (RuntimeException e) { net = null; }
      if (SyncService.isEnabled(this) && !SyncService.running) SyncService.startIfAllowed(this);
      io.execute(() -> Worker.plan(this));
    });
  }

  /** Keeps status and navigation bars hidden from the first frame, after dialogs, pickers, rotation and the keyboard. */
  void hideBars() {
    if (Build.VERSION.SDK_INT >= 30) {
      getWindow().setDecorFitsSystemWindows(false);
      WindowManager.LayoutParams lp = getWindow().getAttributes();
      if (lp.layoutInDisplayCutoutMode != WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS) {
        lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS;
        getWindow().setAttributes(lp);
      }
      WindowInsetsController c = getWindow().getInsetsController();
      if (c != null) {
        if (!settling) c.hide(WindowInsets.Type.systemBars()); // a hide() now would take the bars out of settleBars' hands
        c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        int mask = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
        c.setSystemBarsAppearance(darkBars ? 0 : mask, mask);
      }
    } else {
      if (Build.VERSION.SDK_INT >= 28) {
        WindowManager.LayoutParams lp = getWindow().getAttributes();
        lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        getWindow().setAttributes(lp);
      }
      @SuppressWarnings("deprecation") int flags = View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
        | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION;
      if (!darkBars) flags |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
      getWindow().getDecorView().setSystemUiVisibility(flags);
    }
  }
  /** Android can leave its bars (or a tablet's app strip) over the app although they were sent away, mostly after the home button on a slow device.
      Sending them away once more does nothing then, because Android believes it is done: let them in for one frame and send them away anew. */
  void checkBars() {
    hideBars();
    if (settling || Build.VERSION.SDK_INT < 30 || hidden || root == null || !hasWindowFocus() || isInMultiWindowMode()) return;
    WindowInsets in = root.getRootWindowInsets(); WindowInsetsController c = getWindow().getInsetsController();
    if (in == null || c == null || in.isVisible(WindowInsets.Type.ime()) || !in.isVisible(WindowInsets.Type.statusBars()) && !in.isVisible(WindowInsets.Type.navigationBars())) return;
    c.show(WindowInsets.Type.systemBars()); root.post(this::hideBars);
  }
  boolean barsAgain; // back from another app: the hidden bars must be put on the screen as hidden once more
  boolean settling; int settleTries;
  final Runnable settle = this::settleBars, settleEnd = () -> settled(false);
  void settleSoon() { if (!barsAgain || root == null) return; settleTries = 0; root.removeCallbacks(settle); root.postDelayed(settle, 400); root.postDelayed(settle, 1500); root.postDelayed(settle, 4000); }
  /** On a slow device the last step of hiding can get lost while the app comes back: Android says "hidden", the bars stay drawn, and hide() does nothing.
      Take hold of the bars and put them at their hidden place directly, without an animation; on a healthy device nothing is seen of it. */
  void settleBars() {
    if (settling || Build.VERSION.SDK_INT < 30 || hidden || root == null || !hasWindowFocus() || isInMultiWindowMode() || isFinishing()) return;
    WindowInsets in = root.getRootWindowInsets(); WindowInsetsController c = getWindow().getInsetsController();
    if (in == null || c == null || in.isVisible(WindowInsets.Type.ime()) || in.isVisible(WindowInsets.Type.statusBars()) || in.isVisible(WindowInsets.Type.navigationBars())) return; // still visible: checkBars() does it
    settling = true; root.postDelayed(settleEnd, 1200); // never wait for an answer that does not come
    try {
      c.controlWindowInsetsAnimation(WindowInsets.Type.systemBars(), 0, null, null, new android.view.WindowInsetsAnimationControlListener() {
        @Override public void onReady(android.view.WindowInsetsAnimationController a, int types) {
          try { a.setInsetsAndAlpha(a.getHiddenStateInsets(), 0f, 1f); } catch (RuntimeException e) { /* taken away meanwhile */ }
          try { a.finish(false); } catch (RuntimeException e) { root.post(() -> settled(false)); }
        }
        @Override public void onFinished(android.view.WindowInsetsAnimationController a) { root.post(() -> settled(true)); }
        @Override public void onCancelled(android.view.WindowInsetsAnimationController a) { root.post(() -> settled(false)); }
      });
    } catch (RuntimeException e) { settled(false); }
  }
  void settled(boolean ok) { if (!settling) return; settling = false; root.removeCallbacks(settleEnd); hideBars(); if (!ok && ++settleTries < 6) root.postDelayed(settle, 700); }
  /** Android is short of memory, or the app went to the background: let go of what can be made again, so Android does not close the book. */
  @Override public void onTrimMemory(int level) { super.onTrimMemory(level); if (ready && level >= 10) js("window.__trim&&__trim()"); }
  void sendInsets() { if (ready) js("window.__insets&&__insets(" + cutT + "," + cutR + "," + cutB + "," + cutL + ")"); }
  @Override protected void onResume() { super.onResume(); hidden = false; if (root != null) unpinOld(); lockIfNeeded(); sendViewed(); hideBars(); if (root != null) { root.post(this::hideBars); for (int ms : new int[]{ 700, 2500, 6000, 12000 }) root.postDelayed(this::checkBars, ms); } if (ready) { js("window.__resume&&__resume()"); js("window.__bgState&&__bgState()"); } }
  @Override protected void onPause() { hidden = true; barsAgain = true; if (root != null) root.removeCallbacks(settle); super.onPause(); }
  @Override protected void onStop() { super.onStop(); if (!isChangingConfigurations() && cover == null) leftAt = android.os.SystemClock.elapsedRealtime(); }

  /* the fingerprint lock: a plain sheet over the whole app until the owner of the device is recognised */
  private android.widget.FrameLayout cover; private long leftAt = -1; private boolean asking; private String goBook;
  private boolean lockOn() { return getPreferences(MODE_PRIVATE).getBoolean("lock", false); }
  private boolean canLock() { return Build.VERSION.SDK_INT >= 30 && getSystemService(android.hardware.biometrics.BiometricManager.class).canAuthenticate(LOCK) == android.hardware.biometrics.BiometricManager.BIOMETRIC_SUCCESS; }
  private static final int LOCK = 0x000000FF | 0x00008000; // BIOMETRIC_WEAK or the screen lock of the device
  /** Behind the lock, or about to be: what a widget, a notification or another app asked for waits until it is open. */
  private boolean locked() { return cover != null || lockOn() && canLock() && (leftAt < 0 || hidden && android.os.SystemClock.elapsedRealtime() - leftAt >= 60000); }
  void lockIfNeeded() {
    if (!lockOn() || !canLock()) { uncover(); return; }
    if (cover == null && leftAt >= 0 && android.os.SystemClock.elapsedRealtime() - leftAt < 60000) return; // back within a minute (a file chooser, another app)
    if (cover == null) {
      cover = new android.widget.FrameLayout(this); cover.setBackgroundColor(getPreferences(MODE_PRIVATE).getInt("bg", Color.parseColor("#eceae4"))); cover.setClickable(true);
      Button b = new Button(this); b.setText("Unlock Nightstand"); b.setAllCaps(false); b.setOnClickListener(v -> { asking = false; lockIfNeeded(); });
      cover.addView(b, new android.widget.FrameLayout.LayoutParams(-2, -2, Gravity.CENTER)); addContentView(cover, new ViewGroup.LayoutParams(-1, -1)); web.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS);
      web.clearFocus(); web.setFocusable(false); ((android.view.inputmethod.InputMethodManager) getSystemService(INPUT_METHOD_SERVICE)).hideSoftInputFromWindow(web.getWindowToken(), 0); if (siteDialog != null) siteDialog.hide();
    }
    if (!asking) recognise("Unlock Nightstand", ok -> { if (ok) { leftAt = android.os.SystemClock.elapsedRealtime(); uncover(); } });
  }
  private void uncover() { if (cover != null) { ((ViewGroup) cover.getParent()).removeView(cover); cover = null; web.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_AUTO); web.setFocusable(true); web.setFocusableInTouchMode(true); web.requestFocus(); if (siteDialog != null) siteDialog.show(); sendViewed(); } }
  private void hidePreview() { if (Build.VERSION.SDK_INT >= 33) setRecentsScreenshotEnabled(!lockOn()); }
  interface Known { void done(boolean ok); }
  @android.annotation.TargetApi(30) private void recognise(String title, Known f) {
    asking = true;
    new android.hardware.biometrics.BiometricPrompt.Builder(this).setTitle(title).setAllowedAuthenticators(LOCK).build().authenticate(new android.os.CancellationSignal(), getMainExecutor(), new android.hardware.biometrics.BiometricPrompt.AuthenticationCallback() {
      @Override public void onAuthenticationSucceeded(android.hardware.biometrics.BiometricPrompt.AuthenticationResult r) { asking = false; f.done(true); }
      @Override public void onAuthenticationError(int c, CharSequence m) { asking = false; f.done(false); }
    });
  }

  /** All notes of a book as a PDF in Downloads: [[kind, text], ...]; Android's own text layout, so every script works. */
  @android.annotation.TargetApi(29) private Uri notesPdf(String name, JSONArray l) throws Exception {
    android.graphics.pdf.PdfDocument d = new android.graphics.pdf.PdfDocument(); int W = 595, H = 842, M = 56, n = 1; float y = M;
    android.graphics.pdf.PdfDocument.Page pg = d.startPage(new android.graphics.pdf.PdfDocument.PageInfo.Builder(W, H, n).create());
    for (int i = 0; i < l.length(); i++) {
      String k = l.getJSONArray(i).getString(0), t = l.getJSONArray(i).getString(1); boolean head = k.equals("title"), q = k.startsWith("q"), dim = k.equals("page");
      android.text.TextPaint p = new android.text.TextPaint(android.graphics.Paint.ANTI_ALIAS_FLAG); p.setTextSize(head ? 22 : dim ? 9.5f : 12); p.setColor(dim ? 0xff777777 : 0xff222222);
      p.setTypeface(android.graphics.Typeface.create(q || head ? "serif" : "sans-serif", head ? android.graphics.Typeface.BOLD : 0));
      int in = q ? 14 : 0; android.text.StaticLayout a = android.text.StaticLayout.Builder.obtain(t, 0, t.length(), p, W - 2 * M - in).setLineSpacing(0, 1.25f).build();
      for (int r = 0; r < a.getLineCount(); r++) {
        float h = a.getLineBottom(r) - a.getLineTop(r);
        if (y + h > H - M) { d.finishPage(pg); pg = d.startPage(new android.graphics.pdf.PdfDocument.PageInfo.Builder(W, H, ++n).create()); y = M; }
        android.graphics.Canvas c = pg.getCanvas();
        if (q) { android.graphics.Paint b = new android.graphics.Paint(); b.setColor(k.equals("qy") ? 0xffe3b505 : k.equals("qg") ? 0xff4a9a5a : k.equals("qb") ? 0xff3f7fbf : k.equals("qr") ? 0xffd1382c : 0xffd0679d); c.drawRect(M, y, M + 3, y + h, b); }
        c.save(); c.translate(M + in, y - a.getLineTop(r)); c.clipRect(0, a.getLineTop(r), W, a.getLineBottom(r)); a.draw(c); c.restore(); y += h;
      }
      y += dim ? 16 : head ? 14 : 5;
    }
    d.finishPage(pg); ContentValues v = new ContentValues(); v.put("_display_name", name + ".pdf"); v.put("mime_type", "application/pdf");
    Uri u = getContentResolver().insert(android.provider.MediaStore.Downloads.EXTERNAL_CONTENT_URI, v); if (u == null) throw new IOException("no place");
    try (OutputStream o = getContentResolver().openOutputStream(u)) { d.writeTo(o); } finally { d.close(); } return u;
  }
  static void bgTick() { MainActivity a = active; if (a != null && !a.isDestroyed() && a.ready) a.js("window.__bgSync&&__bgSync()"); }
  static void notifyBgState() { MainActivity a = active; if (a != null && !a.isDestroyed() && a.ready) a.js("window.__bgState&&__bgState()"); }
  boolean notifOk() { return Build.VERSION.SDK_INT < 33 || checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) == android.content.pm.PackageManager.PERMISSION_GRANTED; }
  boolean batteryOk() { try { android.os.PowerManager pm = (android.os.PowerManager) getSystemService(POWER_SERVICE); return pm != null && pm.isIgnoringBatteryOptimizations(getPackageName()); } catch (RuntimeException e) { return false; } }
  void askBatteryOnce() {
    if (batteryOk() || SyncService.prefs(this).getBoolean("asked_batt", false)) return;
    SyncService.prefs(this).edit().putBoolean("asked_batt", true).apply();
    openBatteryPrompt();
  }
  void openBatteryPrompt() {
    try { startActivity(new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + getPackageName()))); }
    catch (RuntimeException e) { openAppSettings(); }
  }
  void openAppSettings() {
    try { startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName()))); }
    catch (RuntimeException ignored) {}
  }
  @Override public void onRequestPermissionsResult(int req, String[] perms, int[] res) {
    super.onRequestPermissionsResult(req, perms, res);
    if (req == REQ_NOTIF) js("window.__mayTell&&__mayTell()");
    if (req == REQ_NOTIF && SyncService.isEnabled(this)) {
      SyncService.startIfAllowed(this);
      askBatteryOnce();
      notifyBgState();
    }
  }
  @Override public void onWindowFocusChanged(boolean hasFocus) { super.onWindowFocusChanged(hasFocus); if (hasFocus) { hideBars(); if (root != null) { root.post(this::hideBars); root.postDelayed(this::checkBars, 700); settleSoon(); } } }
  @Override public void onConfigurationChanged(Configuration newConfig) { super.onConfigurationChanged(newConfig); hideBars(); if (root != null) root.post(this::hideBars); }

  /** A page without Android's floating Copy/Share bar, which would cover the word meaning. The app has its own bar. */
  static class Page extends WebView {
    Page(Context c) { super(c); }
    @Override public android.view.ActionMode startActionMode(android.view.ActionMode.Callback cb, int type) { return super.startActionMode(new Quiet(cb), type); }
    @Override public android.view.ActionMode startActionModeForChild(View v, android.view.ActionMode.Callback cb, int type) { return super.startActionModeForChild(v, new Quiet(cb), type); }
  }
  static class Quiet extends android.view.ActionMode.Callback2 {
    final android.view.ActionMode.Callback in; Quiet(android.view.ActionMode.Callback c) { in = c; }
    @Override public boolean onCreateActionMode(android.view.ActionMode m, android.view.Menu n) { in.onCreateActionMode(m, n); n.clear(); return true; }
    @Override public boolean onPrepareActionMode(android.view.ActionMode m, android.view.Menu n) { in.onPrepareActionMode(m, n); n.clear(); return true; }
    @Override public boolean onActionItemClicked(android.view.ActionMode m, android.view.MenuItem i) { return in.onActionItemClicked(m, i); }
    @Override public void onDestroyActionMode(android.view.ActionMode m) { in.onDestroyActionMode(m); }
    @Override public void onGetContentRect(android.view.ActionMode m, View v, android.graphics.Rect r) { if (in instanceof android.view.ActionMode.Callback2) ((android.view.ActionMode.Callback2) in).onGetContentRect(m, v, r); else super.onGetContentRect(m, v, r); }
  }

  private static Uri safeUri(Intent i, String key) {
    try { Object o = i.getParcelableExtra(key); return o instanceof Uri ? (Uri) o : null; } catch (RuntimeException e) { return null; }
  }
  @Override protected void onNewIntent(Intent i) {
    super.onNewIntent(i); if (i == null || (i.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return;
    String gb = i.getStringExtra("book"); if (gb != null) { goBook = gb; setIntent(new Intent(Intent.ACTION_MAIN)); sendViewed(); return; }
    String at = i.getStringExtra("open"); if (at != null && at.length() < 300) { goTo = at; setIntent(new Intent(Intent.ACTION_MAIN)); sendViewed(); return; } // from a widget
    boolean any = false;
    // R3: SEND text/plain with an http(s) link wins over a preview picture attached in EXTRA_STREAM
    CharSequence txt = Intent.ACTION_SEND.equals(i.getAction()) ? i.getCharSequenceExtra(Intent.EXTRA_TEXT) : null;
    String ts = txt == null ? null : (txt.length() > 20000 ? txt.subSequence(0, 20000).toString() : txt.toString());
    boolean textLink = ts != null && "text/plain".equals(i.getType()) && ts.toLowerCase(Locale.ROOT).matches("(?s).*https?://\\S+.*");
    if (textLink) {
      link = ts; any = true;
    } else {
      Uri d = i.getData();
      Uri u = Intent.ACTION_SEND.equals(i.getAction()) ? safeUri(i, Intent.EXTRA_STREAM) : Intent.ACTION_VIEW.equals(i.getAction()) ? d : null;
      List<Uri> l = new ArrayList<>(); if (u != null) l.add(u);
      if (Intent.ACTION_SEND_MULTIPLE.equals(i.getAction())) {
        try { ArrayList<?> m = i.getParcelableArrayListExtra(Intent.EXTRA_STREAM); if (m != null) for (Object o : m) if (o instanceof Uri) l.add((Uri) o); } catch (RuntimeException ignored) {}
      }
      for (Uri x : l) if (x != null && "content".equals(x.getScheme()) && !getPackageName().equals(x.getAuthority())) { viewed.add(x); keep(x, i.getFlags()); any = true; }
      if (u == null && ts != null) { link = ts; any = true; } // an article shared from the browser
    }
    if (any) { setIntent(new Intent(Intent.ACTION_MAIN)); sendViewed(); }
  }
  @Override protected void onDestroy() { if (siteDialog != null) { try { siteDialog.dismiss(); } catch (RuntimeException ignored) {} siteDialog = null; } if (active == this) { active = null; SyncService.pageChanged(); Worker.appGone(); } if (net != null) try { ((android.net.ConnectivityManager) getSystemService(CONNECTIVITY_SERVICE)).unregisterNetworkCallback(net); } catch (RuntimeException e) { /* already gone */ } if (tts != null) tts.shutdown(); super.onDestroy(); if (root != null) root.removeAllViews(); if (web != null) web.destroy(); } // else the old page lives on beside the next one, and both save
  void connected(String token, String e) { note = e == null ? "" : e; sendViewed(); }
  void sendViewed() {
    if (!ready || locked()) return; if (note != null) { js("window.__signedIn(" + JSONObject.quote(note) + ")"); note = null; }
    if (goBook != null) { js("window.__goBook(" + JSONObject.quote(goBook) + ")"); goBook = null; }
    if (goTo != null) { js("window.__openAt(" + JSONObject.quote(goTo) + ")"); goTo = null; }
    if (link != null) { js("window.__link(" + JSONObject.quote(link) + ")"); link = null; }
    final List<Uri> l = new ArrayList<>(viewed); viewed.clear(); if (l.size() == 1) io.execute(() -> js("window.__view(" + meta(l.get(0)) + ")")); else if (!l.isEmpty()) io.execute(() -> { JSONArray a = new JSONArray(); for (Uri u : l) a.put(meta(u)); js("window.__many(" + a + ")"); });
  }
  /** The reading lock (lock.js): the volume buttons turn the page, and Android's own app pinning keeps the home gesture, the notification panel and pop-ups away. */
  private volatile boolean reading; private boolean pinned;
  private int pinState() { return ((android.app.ActivityManager) getSystemService(ACTIVITY_SERVICE)).getLockTaskModeState(); }
  void readingLock(boolean on) {
    reading = on; if (!on) { letGo(6); return; }
    try {
      if (pinState() == android.app.ActivityManager.LOCK_TASK_MODE_NONE) { pinned = true; getPreferences(MODE_PRIVATE).edit().putBoolean("pinned", true).commit(); startLockTask(); } // Android asks the reader each time; written down first, so that a crash cannot leave the device pinned
    } catch (RuntimeException e) { android.util.Log.w("Nightstand", "pinning: " + e.getClass().getName()); } // not possible on this device: the page is locked all the same
  }
  /** Unpins, and forgets the pin only when Android has really let go. */
  private void letGo(int tries) {
    if (!pinned || reading) return;
    try { stopLockTask(); } catch (RuntimeException e) { android.util.Log.w("Nightstand", "unpinning: " + e.getClass().getName()); }
    root.postDelayed(() -> {
      if (!pinned || reading) return;
      if (pinState() != android.app.ActivityManager.LOCK_TASK_MODE_NONE) { if (tries > 0) letGo(tries - 1); return; }
      pinned = false; getPreferences(MODE_PRIVATE).edit().remove("pinned").apply(); checkBars(); for (int ms : new int[]{ 600, 1700, 3700 }) root.postDelayed(this::checkBars, ms); // Android brings its bars back when it lets go
    }, 300);
  }
  /** Android closed the page while it was locked: it comes back unlocked, so the device must not stay pinned. */
  private void unpinOld() { if (!reading && getPreferences(MODE_PRIVATE).getBoolean("pinned", false)) { pinned = true; letGo(6); } }
  @Override public boolean dispatchKeyEvent(android.view.KeyEvent e) {
    int k = e.getKeyCode();
    if (reading && cover == null && !(tts != null && ttsOk && tts.isSpeaking()) /* then they set its volume */ && (k == android.view.KeyEvent.KEYCODE_VOLUME_UP || k == android.view.KeyEvent.KEYCODE_VOLUME_DOWN)) {
      if (e.getAction() == android.view.KeyEvent.ACTION_DOWN && e.getRepeatCount() == 0) js("window.__volume&&__volume(" + (k == android.view.KeyEvent.KEYCODE_VOLUME_DOWN ? 1 : -1) + ")");
      return true;
    }
    return super.dispatchKeyEvent(e);
  }
  void handleBack() { if (cover != null) { moveTaskToBack(true); return; } web.evaluateJavascript("window.__back?window.__back():false", r -> { if (!"true".equals(r)) moveTaskToBack(true); }); }
  @SuppressWarnings("deprecation") @Override public void onBackPressed() { handleBack(); }
  void js(String code) { runOnUiThread(() -> web.evaluateJavascript(code, null)); }
  void reply(String cb, Object o) { js("window.__cb(" + JSONObject.quote(cb) + "," + o + ")"); }
  static JSONObject err(String m) { JSONObject o = new JSONObject(); try { o.put("err", m); } catch (JSONException e) { /* cannot happen */ } return o; }

  WebResourceResponse serve(Uri u) {
    String p = u.getPath() == null ? "/" : u.getPath();
    try {
      if (p.equals("/_file")) {
        Uri f = Uri.parse(u.getQueryParameter("u")); if (!"content".equals(f.getScheme())) throw new IOException("not a document");
        // copied to a file first, so a big PDF never sits in the app's memory
        final File t = File.createTempFile("read", ".tmp", getCacheDir()); Map<String, String> h = new HashMap<>();
        try { synchronized (FILE) { h.put("X-Sha", copy(open(f), new FileOutputStream(t))); } } catch (Exception e) { t.delete(); throw e; }
        h.put("Cache-Control", "no-store");
        return new WebResourceResponse("application/octet-stream", null, 200, "OK", h, new FileInputStream(t) { @Override public void close() throws IOException { super.close(); t.delete(); } });
      }
      if (p.equals("/_web")) {
        long cap = 40000000L; String ms = u.getQueryParameter("max");
        if (ms != null) try { long m = Long.parseLong(ms); if (m > 0 && m < cap) cap = m; } catch (NumberFormatException ignored) {}
        return page(this, ua, u.getQueryParameter("u"), cap);
      }
      if (p.equals("/_site")) {
        String k = u.getQueryParameter("k");
        final File t = k == null ? null : siteFiles.remove(k);
        if (t == null || !t.exists()) throw new FileNotFoundException("missing");
        Map<String, String> h = new HashMap<>(); h.put("Cache-Control", "no-store");
        return new WebResourceResponse("text/plain", "utf-8", 200, "OK", h, new FileInputStream(t) { @Override public void close() throws IOException { super.close(); t.delete(); } });
      }
      String t = p.endsWith(".html") ? "text/html" : p.endsWith(".js") ? "text/javascript" : p.endsWith(".json") ? "application/json" : p.endsWith(".woff2") ? "font/woff2" : p.endsWith(".wasm") ? "application/wasm" : p.endsWith("traineddata") ? "application/octet-stream" : "text/plain";
      return new WebResourceResponse(t, t.startsWith("text/") || t.endsWith("json") ? "utf-8" : null, getAssets().open("www" + p));
    } catch (Exception | OutOfMemoryError e) {
      android.util.Log.w("Nightstand", "could not serve a file: " + e.getClass().getName()); // the kind of error only, never the file's name
      Map<String, String> h = new HashMap<>(); h.put("X-Err", p.equals("/_web") ? (e instanceof FileNotFoundException ? "site" : "web") : e instanceof SecurityException ? "permission" : "read");
      return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", h, new ByteArrayInputStream(new byte[0]));
    }
  }
  /** R8: refuse local, private, CGNAT (100.64.0.0/10), 0.0.0.0/8, multicast and IPv4-mapped IPv6 addresses. */
  private static boolean blockedV4(int b0, int b1) {
    return b0 == 0 || b0 == 10 || b0 == 127 || (b0 == 100 && (b1 & 0xc0) == 64) || (b0 == 169 && b1 == 254) || (b0 == 172 && (b1 & 0xf0) == 16) || (b0 == 192 && b1 == 168) || b0 >= 224;
  }
  static boolean blocked(java.net.InetAddress a) {
    if (a.isLoopbackAddress() || a.isAnyLocalAddress() || a.isLinkLocalAddress() || a.isSiteLocalAddress() || a.isMulticastAddress()) return true;
    byte[] b = a.getAddress();
    if (b.length == 4) return blockedV4(b[0] & 0xff, b[1] & 0xff);
    if (b.length == 16) {
      if ((b[0] & 0xfe) == 0xfc) return true; // fc00::/7 unique local
      if ((b[0] & 0xff) == 0xfe && (b[1] & 0xc0) == 0x80) return true; // fe80::/10 link-local
      boolean z10 = true; for (int i = 0; i < 10; i++) if (b[i] != 0) { z10 = false; break; }
      boolean v4map = z10 && ((b[10] == 0 && b[11] == 0) || ((b[10] & 0xff) == 0xff && (b[11] & 0xff) == 0xff)); // ::x.x.x.x or ::ffff:x.x.x.x
      boolean nat64 = b[0] == 0 && b[1] == 0x64 && (b[2] & 0xff) == 0xff && (b[3] & 0xff) == 0x9b && b[4] == 0 && b[5] == 0 && b[6] == 0 && b[7] == 0 && b[8] == 0 && b[9] == 0 && b[10] == 0 && b[11] == 0;
      if (v4map || nat64) return blockedV4(b[12] & 0xff, b[13] & 0xff);
    }
    return false;
  }
  /** Fetches a web page, picture or API answer. Only over https and only from the internet, never from this device or the home network. Sent without cookies. Streams to a temp file (R1). */
  static WebResourceResponse page(Context ctx, String ua, String s, long cap) throws IOException {
    java.net.URL u = new java.net.URL(s);
    for (int hop = 0; hop < 8; hop++) {
      if ("http".equals(u.getProtocol())) u = new java.net.URL("https", u.getHost(), u.getFile()); if (!"https".equals(u.getProtocol())) throw new IOException("not a web page");
      for (java.net.InetAddress a : java.net.InetAddress.getAllByName(u.getHost())) if (blocked(a)) throw new IOException("not on the internet");
      java.net.HttpURLConnection c = (java.net.HttpURLConnection) u.openConnection(); boolean clean = false;
      try {
        c.setInstanceFollowRedirects(false); c.setConnectTimeout(12000); c.setReadTimeout(15000); c.setRequestProperty("User-Agent", u.getHost().endsWith("finance.yahoo.com") ? "Mozilla/5.0" : ua); c.setRequestProperty("Accept", "application/json,text/html,application/xhtml+xml,application/pdf,image/webp,image/png,image/jpeg,*/*;q=0.5"); c.setRequestProperty("Accept-Language", Locale.getDefault().toLanguageTag() + ",en;q=0.7");
        int code = c.getResponseCode(); String to = c.getHeaderField("Location"); if (code >= 300 && code < 400 && to != null) { u = new java.net.URL(u, to); continue; } if (code != 200) throw new FileNotFoundException("answer " + code);
        // small answers (prices, headlines, most articles) stay in memory; from 512 KB on they go to a temp file (R1)
        File f = null; ByteArrayOutputStream mem = new ByteArrayOutputStream(32768); OutputStream o = mem;
        try (InputStream in = c.getInputStream()) {
          byte[] b = new byte[32768]; int n; long tot = 0;
          while ((n = in.read(b)) > 0) {
            tot += n; if (tot > cap) throw new IOException("too big");
            if (f == null && tot > 524288) { f = File.createTempFile("web", ".tmp", ctx.getCacheDir()); o = new FileOutputStream(f); mem.writeTo(o); mem = null; }
            o.write(b, 0, n);
          }
          o.close();
        } catch (IOException | RuntimeException | OutOfMemoryError e) { try { o.close(); } catch (IOException x) { /* gone anyway */ } if (f != null) f.delete(); throw e; }
        Map<String, String> h = new HashMap<>(); h.put("Cache-Control", "no-store"); h.put("X-Content-Type-Options", "nosniff"); h.put("X-Url", u.toExternalForm());
        String ct = c.getContentType(); if (ct != null) h.put("X-Type", ct); // R7: only when server sent one
        final File t = f; clean = true; // read to its end: the connection stays open for the next request to this site
        if (t == null) return new WebResourceResponse("application/octet-stream", null, 200, "OK", h, new ByteArrayInputStream(mem.toByteArray())); // never as a page: nothing in it can run
        return new WebResourceResponse("application/octet-stream", null, 200, "OK", h, new FileInputStream(t) { @Override public void close() throws IOException { super.close(); t.delete(); } }); // never as a page: nothing in it can run
      } finally { if (!clean) c.disconnect(); }
    }
    throw new IOException("too many redirects");
  }
  static byte[] all(InputStream in) throws IOException { try (InputStream s = in) { ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[65536]; int n; while ((n = s.read(b)) > 0) o.write(b, 0, n); return o.toByteArray(); } }
  InputStream open(Uri u) throws IOException { InputStream in = getContentResolver().openInputStream(u); if (in == null) throw new IOException("no data"); return in; }
  static String hex(byte[] a) { StringBuilder s = new StringBuilder(); for (byte x : a) s.append(String.format("%02x", x)); return s.toString(); }
  /** Copies everything and returns its SHA-256. */
  static String copy(InputStream from, OutputStream to) throws IOException {
    try (InputStream in = from; OutputStream o = to) { MessageDigest d = MessageDigest.getInstance("SHA-256"); byte[] b = new byte[65536]; int n; while ((n = in.read(b)) > 0) { d.update(b, 0, n); o.write(b, 0, n); } o.flush(); return hex(d.digest()); }
    catch (java.security.NoSuchAlgorithmException e) { throw new IOException(e); }
  }

  boolean keep(Uri u, int flags) {
    ContentResolver r = getContentResolver(); int rw = Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION;
    try { r.takePersistableUriPermission(u, rw); return true; } catch (SecurityException e) { try { r.takePersistableUriPermission(u, Intent.FLAG_GRANT_READ_URI_PERMISSION); } catch (SecurityException f) { /* this visit only */ } return false; }
  }
  boolean canWrite(Uri u, long flags) {
    if ((flags & Document.FLAG_SUPPORTS_WRITE) == 0) return false;
    return checkUriPermission(u, android.os.Process.myPid(), android.os.Process.myUid(), Intent.FLAG_GRANT_WRITE_URI_PERMISSION) == android.content.pm.PackageManager.PERMISSION_GRANTED;
  }
  JSONObject meta(Uri u) {
    JSONObject o = new JSONObject();
    try {
      o.put("uri", u.toString()); o.put("name", "Document.pdf"); o.put("size", 0); o.put("mod", 0); long fl = 0;
      try (Cursor c = getContentResolver().query(u, null, null, null, null)) {
        if (c != null && c.moveToFirst()) {
          int i = c.getColumnIndex(OpenableColumns.DISPLAY_NAME); if (i >= 0 && !c.isNull(i)) o.put("name", c.getString(i));
          i = c.getColumnIndex(OpenableColumns.SIZE); if (i >= 0) o.put("size", c.getLong(i));
          i = c.getColumnIndex(Document.COLUMN_LAST_MODIFIED); if (i >= 0) o.put("mod", c.getLong(i));
          i = c.getColumnIndex(Document.COLUMN_FLAGS); if (i >= 0) fl = c.getLong(i);
        }
      } catch (RuntimeException e) { o.put("gone", true); }
      o.put("write", canWrite(u, fl)); o.put("rename", (fl & Document.FLAG_SUPPORTS_RENAME) != 0); String a = String.valueOf(u.getAuthority());
      o.put("place", a.contains("google.android.apps.docs") ? "Google Drive" : a.contains("skydrive") || a.contains("onedrive") ? "OneDrive" : "this device");
    } catch (JSONException e) { /* cannot happen */ }
    return o;
  }
  void walk(Uri tree, String id, String dir, int depth, JSONArray out) throws JSONException {
    if (depth > 6 || out.length() >= 2000) return; List<String[]> dirs = new ArrayList<>();
    try (Cursor c = getContentResolver().query(DocumentsContract.buildChildDocumentsUriUsingTree(tree, id), new String[] {Document.COLUMN_DOCUMENT_ID, Document.COLUMN_DISPLAY_NAME, Document.COLUMN_MIME_TYPE, Document.COLUMN_SIZE, Document.COLUMN_LAST_MODIFIED}, null, null, null)) {
      while (c != null && c.moveToNext()) {
        String m = c.getString(2), name = c.getString(1);
        if (Document.MIME_TYPE_DIR.equals(m)) dirs.add(new String[] {c.getString(0), name == null ? "" : name});
        else if ("application/pdf".equals(m) || (name != null && name.toLowerCase(Locale.ROOT).matches(".*\\.(pdf|epub|txt|md|zip)"))) out.put(new JSONObject().put("uri", DocumentsContract.buildDocumentUriUsingTree(tree, c.getString(0)).toString()).put("name", name).put("folder", dir).put("size", c.getLong(3)).put("mod", c.getLong(4)));
      }
    }
    for (String[] d : dirs) walk(tree, d[0], d[1], depth + 1, out);
  }

  @Override protected void onActivityResult(int req, int res, Intent d) {
    hideBars(); if (root != null) root.post(this::hideBars);
    if (req == Drive.ASK) { drive.answered(res, d, this::connected); return; }
    if (req == VOICE) { String v = voiceCb; voiceCb = null; if (v == null) return; List<String> said = res == RESULT_OK && d != null ? d.getStringArrayListExtra(android.speech.RecognizerIntent.EXTRA_RESULTS) : null; try { reply(v, said == null || said.isEmpty() ? err("cancelled") : new JSONObject().put("t", said.get(0))); } catch (JSONException x) { reply(v, err("cancelled")); } return; }
    if (req == SAVE) { final String c = saveCb, k = saveKey; saveCb = saveKey = null; if (c == null) return; final Uri to = res == RESULT_OK && d != null ? d.getData() : null; io.execute(() -> export(c, k, to, to != null && meta(to).optLong("size", 1) == 0)); return; }
    if (req == OUT) { final String c = outCb; outCb = null; outDirs.clear(); if (c == null) return; JSONArray a = new JSONArray(); if (res == RESULT_OK && d != null && d.getData() != null) try { a.put(new JSONObject().put("uri", d.getData().toString())); } catch (JSONException x) { /* cannot happen */ } reply(c, a); return; }
    final String cb = pickCb; pickCb = null;
    if (cb == null && (res != RESULT_OK || d == null)) return;
    if (res != RESULT_OK || d == null) { reply(cb, new JSONArray()); return; }
    final List<Uri> us = new ArrayList<>(); if (d.getClipData() != null) for (int i = 0; i < d.getClipData().getItemCount(); i++) us.add(d.getClipData().getItemAt(i).getUri()); else if (d.getData() != null) us.add(d.getData());
    for (Uri u : us) keep(u, d.getFlags());
    if (cb == null) { // Android closed the app while the picker was open: open the choice all the same
      if (req == PICK) { viewed.addAll(us); sendViewed(); } else if (!us.isEmpty()) { final Uri t = us.get(0); io.execute(() -> { String n = "Folder"; try { n = meta(DocumentsContract.buildDocumentUriUsingTree(t, DocumentsContract.getTreeDocumentId(t))).optString("name", n); } catch (Exception e) { /* keep the plain name */ } final String m = n; runOnUiThread(() -> { folder = "window.__folder(" + JSONObject.quote(t.toString()) + "," + JSONObject.quote(m) + ")"; if (ready) { js(folder); folder = null; } }); }); }
      return;
    }
    if (req == PICK && !us.isEmpty() && !String.valueOf(us.get(0).getAuthority()).contains("media")) getPreferences(MODE_PRIVATE).edit().putString("last", us.get(0).toString()).apply();
    io.execute(() -> {
      JSONArray a = new JSONArray();
      for (Uri u : us) if (req == TREE) { JSONObject o = new JSONObject(); try { o.put("uri", u.toString()); String n = DocumentsContract.getTreeDocumentId(u); JSONObject m = meta(DocumentsContract.buildDocumentUriUsingTree(u, n)); o.put("name", "Document.pdf".equals(m.optString("name")) ? "Folder" : m.optString("name")); o.put("place", m.optString("place")); } catch (Exception e) { continue; } a.put(o); } else a.put(meta(u));
      reply(cb, a);
    });
  }

  /** Writes a file the page handed over (in parts) into a new document, and takes the empty document away again if that fails. */
  void export(String cb, String key, Uri to, boolean made) {
    File f = key == null ? null : parts.remove(key);
    try {
      if (to == null) { reply(cb, err("cancelled")); return; }
      if (f == null) throw new IOException("read");
      OutputStream o; try { o = getContentResolver().openOutputStream(to, "wt"); } catch (SecurityException e) { throw e; } catch (Exception e) { o = getContentResolver().openOutputStream(to, "rwt"); } if (o == null) throw new IOException("cannot write"); copy(new FileInputStream(f), o);
      reply(cb, new JSONObject().put("uri", to.toString()));
    } catch (Exception | OutOfMemoryError e) {
      if (to != null && made) try { DocumentsContract.deleteDocument(getContentResolver(), to); } catch (Exception x) { /* nothing to take away */ }
      reply(cb, err(noSave(e)));
    } finally { if (f != null) f.delete(); }
  }
  static String noSave(Throwable e) { for (Throwable x = e; x != null; x = x.getCause()) if (String.valueOf(x.getMessage()).matches("(?s).*(ENOSPC|No space).*")) return "There is no room left where the books are saved."; return "The file could not be saved there."; }
  /** The folder with this name inside another one of an export; made when it is not there. */
  String outDir(Uri tree, String parent, String name) throws IOException {
    String key = tree + "\n" + parent + "\n" + name, had = outDirs.get(key); if (had != null) return had;
    try (Cursor c = getContentResolver().query(DocumentsContract.buildChildDocumentsUriUsingTree(tree, parent), new String[] {Document.COLUMN_DOCUMENT_ID, Document.COLUMN_DISPLAY_NAME, Document.COLUMN_MIME_TYPE}, null, null, null)) {
      while (c != null && c.moveToNext()) if (Document.MIME_TYPE_DIR.equals(c.getString(2)) && name.equalsIgnoreCase(c.getString(1))) { outDirs.put(key, c.getString(0)); return c.getString(0); }
    }
    Uri n = DocumentsContract.createDocument(getContentResolver(), DocumentsContract.buildDocumentUriUsingTree(tree, parent), Document.MIME_TYPE_DIR, name); if (n == null) throw new IOException("cannot write");
    String id = DocumentsContract.getDocumentId(n); outDirs.put(key, id); return id;
  }

  class Bridge {
    /** The folder an export goes to: for this one time, and never taken for a folder to import. */
    @JavascriptInterface public void pickOut(String cb) {
      runOnUiThread(() -> { if (outCb != null) reply(outCb, new JSONArray()); outCb = cb; try { startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION), OUT); } catch (ActivityNotFoundException e) { outCb = null; reply(cb, err("No file picker on this device")); } });
    }
    /** Saves one file where the reader chooses. */
    @JavascriptInterface public void saveAs(String cb, String key, String name, String mime) {
      runOnUiThread(() -> {
        if (saveCb != null) { File f = parts.remove(key); if (f != null) f.delete(); reply(cb, err("cancelled")); return; }
        saveCb = cb; saveKey = key;
        try { startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(mime).putExtra(Intent.EXTRA_TITLE, name), SAVE); }
        catch (ActivityNotFoundException e) { saveCb = saveKey = null; File f = parts.remove(key); if (f != null) f.delete(); reply(cb, err("No file picker on this device")); }
      });
    }
    /** Saves one file of many into a chosen folder; dirs: the folders inside it, as a list. Never writes over a file: Android gives a second one its own name. */
    @JavascriptInterface public void saveIn(String cb, String key, String tree, String dirs, String name, String mime) {
      io.execute(() -> {
        Uri to = null; Throwable why = null;
        try {
          Uri t = Uri.parse(tree); String at = DocumentsContract.getTreeDocumentId(t); JSONArray l = new JSONArray(dirs); for (int i = 0; i < l.length(); i++) at = outDir(t, at, l.getString(i));
          to = DocumentsContract.createDocument(getContentResolver(), DocumentsContract.buildDocumentUriUsingTree(t, at), mime, name);
        } catch (Exception e) { why = e; }
        if (to == null) { outDirs.clear(); File f = parts.remove(key); if (f != null) f.delete(); reply(cb, err(noSave(why))); return; }
        export(cb, key, to, true);
      });
    }
    /** A button on the home screen with the cover of one book. */
    @JavascriptInterface public boolean pin(String id, String title, String b64) {
      android.content.pm.ShortcutManager m = getSystemService(android.content.pm.ShortcutManager.class); if (m == null || !m.isRequestPinShortcutSupported()) return false;
      android.graphics.Bitmap out = android.graphics.Bitmap.createBitmap(324, 324, android.graphics.Bitmap.Config.ARGB_8888); android.graphics.Canvas c = new android.graphics.Canvas(out); c.drawColor(Color.parseColor("#2b3b4d"));
      try { byte[] d = Base64.decode(b64, Base64.DEFAULT); android.graphics.Bitmap a = android.graphics.BitmapFactory.decodeByteArray(d, 0, d.length); float s = Math.min(150f / a.getWidth(), 212f / a.getHeight()), w = a.getWidth() * s, h = a.getHeight() * s; c.drawBitmap(a, null, new android.graphics.RectF(162 - w / 2, 162 - h / 2, 162 + w / 2, 162 + h / 2), new android.graphics.Paint(android.graphics.Paint.FILTER_BITMAP_FLAG)); } catch (RuntimeException e) { /* no cover: the plain colour */ }
      Intent go = new Intent(MainActivity.this, MainActivity.class).setAction(Intent.ACTION_MAIN).putExtra("book", id);
      String t = title.isEmpty() ? "Book" : title; return m.requestPinShortcut(new android.content.pm.ShortcutInfo.Builder(MainActivity.this, "book-" + id).setShortLabel(t.length() > 24 ? t.substring(0, 24) : t).setLongLabel(t).setIcon(android.graphics.drawable.Icon.createWithAdaptiveBitmap(out)).setIntent(go).build(), null);
    }
    /** What the home screen widgets show, and the small covers in them. */
    @JavascriptInterface public boolean widgetsOn() { return Widgets.any(MainActivity.this); }
    @JavascriptInterface public boolean addWidget(String kind) {
      if (Build.VERSION.SDK_INT < 31) return false; android.appwidget.AppWidgetManager m = getSystemService(android.appwidget.AppWidgetManager.class);
      return m != null && m.isRequestPinAppWidgetSupported() && m.requestPinAppWidget(new ComponentName(MainActivity.this, "stats".equals(kind) ? Widgets.Stats.class : "today".equals(kind) ? Widgets.Today.class : Widgets.Read.class), null, null);
    }
    @JavascriptInterface public void widgets(String json) { if (json.length() < 200000) io.execute(() -> Widgets.put(MainActivity.this, json)); }
    @JavascriptInterface public boolean widgetCover(String id, String b64) {
      File f = Widgets.cover(MainActivity.this, id); if (b64.isEmpty()) return f.exists(); if (b64.length() > 100000) return false;
      try { f.getParentFile().mkdirs(); try (OutputStream o = new FileOutputStream(f)) { o.write(Base64.decode(b64, Base64.DEFAULT)); } return true; } catch (IOException | RuntimeException e) { return false; }
    }
    /** Android's own speech window: it listens, not this app, so no microphone permission is needed. */
    @JavascriptInterface public void voice(String cb, String lang) { runOnUiThread(() -> {
      if (voiceCb != null) reply(voiceCb, err("cancelled")); voiceCb = cb;
      try { startActivityForResult(new Intent(android.speech.RecognizerIntent.ACTION_RECOGNIZE_SPEECH).putExtra(android.speech.RecognizerIntent.EXTRA_LANGUAGE_MODEL, android.speech.RecognizerIntent.LANGUAGE_MODEL_FREE_FORM).putExtra(android.speech.RecognizerIntent.EXTRA_LANGUAGE, lang).putExtra(android.speech.RecognizerIntent.EXTRA_PROMPT, lang.startsWith("hi") ? "अपना सवाल पूछिए" : "Ask your question"), VOICE); }
      catch (RuntimeException e) { voiceCb = null; reply(cb, err("novoice")); }
    }); }
    @JavascriptInterface public void notesPdf(String cb, String name, String list) { io.execute(() -> { try {
      if (Build.VERSION.SDK_INT < 29) { reply(cb, err("old")); return; }
      Uri u = MainActivity.this.notesPdf(name, new JSONArray(list)); reply(cb, new JSONObject().put("uri", u.toString()));
    } catch (Exception | OutOfMemoryError e) { reply(cb, err("pdf")); } }); }
    @JavascriptInterface public void sharePdf(String uri) { runOnUiThread(() -> { Uri u = Uri.parse(uri); if (!"media".equals(u.getAuthority())) return; Intent i = new Intent(Intent.ACTION_SEND).setType("application/pdf").putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION); i.setClipData(ClipData.newRawUri("", u)); startActivity(Intent.createChooser(i, "Notes")); }); }
    @JavascriptInterface public String lockState() { return !canLock() ? "none" : lockOn() ? "on" : "off"; }
    @JavascriptInterface public void lockSet(String cb, boolean on) { runOnUiThread(() -> { if (!canLock()) { reply(cb, err("nolock")); return; } recognise(on ? "Turn on the lock" : "Turn off the lock", ok -> { if (ok) { leftAt = android.os.SystemClock.elapsedRealtime(); getPreferences(MODE_PRIVATE).edit().putBoolean("lock", on).apply(); hidePreview(); Widgets.hide(MainActivity.this, on); leftAt = android.os.SystemClock.elapsedRealtime(); } reply(cb, ok ? new JSONObject() : err("cancelled")); }); }); }
    @JavascriptInterface public void ready() { runOnUiThread(() -> { ready = true; sendInsets(); sendViewed(); if (folder != null) { js(folder); folder = null; } }); }
    @JavascriptInterface public String deviceInfo() {
      JSONObject o = new JSONObject();
      try {
        String mk = Build.MANUFACTURER == null ? "" : Build.MANUFACTURER.trim(), md = Build.MODEL == null ? "" : Build.MODEL.trim();
        String model = !mk.isEmpty() && !md.toLowerCase(Locale.ROOT).startsWith(mk.toLowerCase(Locale.ROOT)) ? mk + " " + md : md;
        String name = null; try { name = Settings.Global.getString(getContentResolver(), Settings.Global.DEVICE_NAME); } catch (Exception ignored) {}
        if (name == null || name.trim().isEmpty()) name = model;
        String ver = ""; try { ver = getPackageManager().getPackageInfo(getPackageName(), 0).versionName; } catch (Exception ignored) {}
        android.app.ActivityManager.MemoryInfo mi = new android.app.ActivityManager.MemoryInfo(); ((android.app.ActivityManager) getSystemService(ACTIVITY_SERVICE)).getMemoryInfo(mi); o.put("ram", Math.round(mi.totalMem / 1e8) / 10.0); // GB, for this device only: decides how much is kept ready
        o.put("name", name.trim()); o.put("model", model); o.put("ver", ver == null ? "" : ver);
      } catch (JSONException ignored) {}
      return o.toString();
    }
    @JavascriptInterface public void pick(String cb, boolean folder) {
      runOnUiThread(() -> {
        Intent i = folder ? new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE) : new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*").putExtra(Intent.EXTRA_MIME_TYPES, new String[] {"application/pdf", "application/epub+zip", "text/plain", "text/markdown", "application/zip", "application/x-zip-compressed"}).putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
        // start where the last PDF came from, else in Downloads: files under "Recent" are read-only
        String last = getPreferences(MODE_PRIVATE).getString("last", "content://com.android.externalstorage.documents/document/primary%3ADownload");
        i.putExtra(DocumentsContract.EXTRA_INITIAL_URI, Uri.parse(last));
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
        pickCb = cb; try { startActivityForResult(i, folder ? TREE : PICK); } catch (ActivityNotFoundException e) { pickCb = null; reply(cb, err("No file picker on this device")); }
      });
    }
    @JavascriptInterface public void list(String cb, String tree) { io.execute(() -> { try { Uri t = Uri.parse(tree); JSONArray a = new JSONArray(); String top = DocumentsContract.getTreeDocumentId(t); walk(t, top, top.substring(Math.max(top.lastIndexOf('/'), top.lastIndexOf(':')) + 1), 0, a); reply(cb, a); } catch (Exception e) { reply(cb, err("This folder can no longer be read. Add it again.")); } }); }
    @JavascriptInterface public void info(String cb, String uri) { io.execute(() -> reply(cb, meta(Uri.parse(uri)))); }
    @JavascriptInterface public void rename(String cb, String uri, String newName) {
      io.execute(() -> {
        Uri u = Uri.parse(uri); if (!"content".equals(u.getScheme())) { reply(cb, err("norename")); return; }
        synchronized (FILE) {
          try {
            if (!meta(u).optBoolean("rename", false)) { reply(cb, err("norename")); return; }
            Uri nu = DocumentsContract.renameDocument(getContentResolver(), u, newName);
            if (nu == null) { reply(cb, err("norename")); return; }
            if (!nu.equals(u)) keep(nu, Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
            reply(cb, meta(nu));
          } catch (Exception e) { reply(cb, err("norename")); }
        }
      });
    }
    @JavascriptInterface public void part(String key, String b64) throws IOException {
      File f = parts.get(key); if (f == null) parts.put(key, f = File.createTempFile("write", ".tmp", getCacheDir()));
      try (FileOutputStream o = new FileOutputStream(f, true)) { o.write(Base64.decode(b64, Base64.NO_WRAP)); }
    }
    /** Overwrites a document. Refuses if it changed since the app read it; keeps the old bytes and puts them back if the write fails. */
    @JavascriptInterface public void write(String cb, String key, String uri, String known) {
      io.execute(() -> {
        File f = parts.remove(key); Uri u = Uri.parse(uri); if (f == null || !"content".equals(u.getScheme())) { if (f != null) f.delete(); reply(cb, err("read")); return; }
        synchronized (FILE) { try {
          byte[] head = new byte[2]; try (InputStream in = new FileInputStream(f)) { in.read(head); } if (f.length() < 100 || !((head[0] == '%' && head[1] == 'P') || (head[0] == 'P' && head[1] == 'K'))) throw new IOException("bad output");
          File dir = new File(getFilesDir(), "previous"); dir.mkdirs(); File bak = new File(dir, hex(MessageDigest.getInstance("SHA-256").digest(uri.getBytes("UTF-8"))).substring(0, 24) + ".pdf"), tmp = new File(dir, "now.tmp"), half = new File(dir, bak.getName() + ".half"); // half: there while a write is under way
          // stopped in the middle of the last write (battery empty, app closed): what is there now is our own cut-off file, which may be replaced
          boolean cut = half.exists() && bak.length() > 100 && !whole(u);
          if (!cut) {
            if (!MainActivity.copy(open(u), new FileOutputStream(tmp)).equals(known)) { tmp.delete(); reply(cb, err("changed")); return; }
            if (!tmp.renameTo(bak)) throw new IOException("no room for a safety copy");
          }
          String sum; half.createNewFile();
          try { sum = put(u, f); half.delete(); } catch (Exception e) { try { put(u, bak); half.delete(); } catch (Exception g) { /* the old bytes stay in previous/ */ } throw e; }
          JSONObject m = meta(u); m.put("sha", sum); reply(cb, m);
        } catch (SecurityException e) { reply(cb, err("readonly")); } catch (Exception | OutOfMemoryError e) { reply(cb, err(String.valueOf(e.getMessage()))); } finally { if (f != null) f.delete(); } }
      });
    }
    /** Is the PDF or EPUB there to its last byte? */
    boolean whole(Uri u) {
      try (InputStream in = open(u)) {
        byte[] b = new byte[65536]; StringBuilder t = new StringBuilder(); int n;
        while ((n = in.read(b)) > 0) { t.append(new String(b, 0, n, "ISO-8859-1")); if (t.length() > 140000) t.delete(0, t.length() - 70000); }
        return t.indexOf("%%EOF", Math.max(0, t.length() - 2048)) >= 0 || t.lastIndexOf("PK\005\006") >= 0;
      } catch (Exception e) { return true; /* could not be read just now: leave it to the usual check, never overwrite on a guess */ }
    }
    String put(Uri u, File a) throws IOException { // cloud apps differ in which "replace everything" mode they accept
      try { return put(u, a, "wt"); } catch (SecurityException e) { throw e; } catch (Exception e) { return put(u, a, "rwt"); }
    }
    String put(Uri u, File a, String mode) throws IOException { OutputStream o = getContentResolver().openOutputStream(u, mode); if (o == null) throw new IOException("cannot write"); return MainActivity.copy(new FileInputStream(a), o); }
    @JavascriptInterface public boolean linked() { return drive.linked(); }
    @JavascriptInterface public void signIn() { runOnUiThread(() -> drive.connect(MainActivity.this::connected)); }
    @JavascriptInterface public void signOut() { runOnUiThread(drive::forget); }
    @JavascriptInterface public void token(String cb, boolean stale) { runOnUiThread(() -> drive.token(stale, (t, e) -> { try { reply(cb, e != null ? err(e) : new JSONObject().put("t", t).put("until", System.currentTimeMillis() + 240000)); } catch (JSONException x) { reply(cb, err("auth")); } })); }
    @JavascriptInterface public void aiToken(String cb) { runOnUiThread(() -> drive.aiToken((t, e) -> { try { reply(cb, e != null ? err(e) : new JSONObject().put("t", t)); } catch (JSONException x) { reply(cb, err("auth")); } })); }
    @JavascriptInterface public void siteLogin(String cb, String url) { runOnUiThread(() -> openSiteLogin(cb, url)); }
    @JavascriptInterface public void siteSignOut() {
      runOnUiThread(() -> {
        try { CookieManager cm = CookieManager.getInstance(); cm.removeAllCookies(null); cm.flush(); }
        catch (RuntimeException ignored) {}
        // never deleteAllData(): the library itself lives in the same store, under the app's own address
        try { WebStorage ws = WebStorage.getInstance(); ws.getOrigins(m -> { if (m != null) for (Object o : m.keySet()) { String k = String.valueOf(o); if (!k.contains(HOST)) ws.deleteOrigin(k); } }); }
        catch (RuntimeException ignored) {}
      });
    }
    /** Reads one sentence aloud, then calls __spoke(id, ok). */
    @JavascriptInterface public void speak(String id, String text, float rate) { runOnUiThread(() -> {
      nextId = id; nextText = text; nextRate = rate; if (tts != null) { if (ttsOk) say(id, text, rate); return; } // still starting: the newest sentence is said when it is ready
      tts = new android.speech.tts.TextToSpeech(MainActivity.this, st -> runOnUiThread(() -> {
        ttsOk = st == android.speech.tts.TextToSpeech.SUCCESS; if (!ttsOk) { if (tts != null) tts.shutdown(); tts = null; spoke(nextId, false); return; }
        tts.setOnUtteranceProgressListener(new android.speech.tts.UtteranceProgressListener() { @Override public void onStart(String i) {} @Override public void onDone(String i) { spoke(i, true); } @Override public void onError(String i) { spoke(i, false); } });
        if (nextId != null) say(nextId, nextText, nextRate);
      }));
    }); }
    void say(String id, String text, float rate) { tts.setSpeechRate(rate); if (tts.speak(text, android.speech.tts.TextToSpeech.QUEUE_FLUSH, null, id) != android.speech.tts.TextToSpeech.SUCCESS) { tts.shutdown(); tts = null; ttsOk = false; spoke(id, false); } } // the voice app was updated or closed: the next press starts it anew
    void spoke(String id, boolean ok) { js("window.__spoke&&__spoke(" + JSONObject.quote(id) + "," + ok + ")"); }
    @JavascriptInterface public void hush() { runOnUiThread(() -> { nextId = null; if (tts != null && ttsOk) tts.stop(); }); }
    @JavascriptInterface public void lock(boolean on) { runOnUiThread(() -> readingLock(on)); }
    @JavascriptInterface public void awake(boolean on) { runOnUiThread(() -> { if (on) getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else getWindow().clearFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); }); }
    @SuppressWarnings("deprecation") @JavascriptInterface public void bars(String color, boolean dark) { runOnUiThread(() -> { darkBars = dark; int c = Color.parseColor(color); web.setBackgroundColor(c); root.setBackgroundColor(c); getPreferences(MODE_PRIVATE).edit().putInt("bg", c).putBoolean("dark", dark).apply(); if (Build.VERSION.SDK_INT < 30) { getWindow().setStatusBarColor(c); getWindow().setNavigationBarColor(c); } hideBars(); }); }
    @JavascriptInterface public void share(String title, String text) { runOnUiThread(() -> { try { startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_SUBJECT, title).putExtra(Intent.EXTRA_TEXT, text), "Share notes")); } catch (RuntimeException e) { tooLong(); } }); }
    /** Android hands at most about 1 MB from app to app and throws above it, which would close the app. */
    void tooLong() { android.widget.Toast.makeText(MainActivity.this, "Too long to hand over at once. Try one book, or a shorter piece.", android.widget.Toast.LENGTH_LONG).show(); }
    @JavascriptInterface public void shareGemini(String title, String text) { runOnUiThread(() -> {
      Intent i = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_SUBJECT, title).putExtra(Intent.EXTRA_TEXT, text);
      Intent g = new Intent(i).setPackage("com.google.android.apps.bard");
      if (g.resolveActivity(getPackageManager()) != null) startActivity(g);
      else startActivity(Intent.createChooser(i, "Explain with"));
    }); }
    @JavascriptInterface public void copy(String text) { runOnUiThread(() -> { try { ((ClipboardManager) getSystemService(CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("Nightstand", text)); } catch (RuntimeException e) { tooLong(); } }); }
    @JavascriptInterface public String bgState() {
      JSONObject o = new JSONObject();
      try {
        o.put("on", SyncService.isEnabled(MainActivity.this));
        o.put("running", SyncService.running);
        o.put("notif", notifOk());
        o.put("battery", batteryOk());
        o.put("samsung", Build.MANUFACTURER != null && Build.MANUFACTURER.toLowerCase(Locale.ROOT).contains("samsung"));
        o.put("ticks", SyncService.delivered);
      } catch (JSONException ignored) {}
      return o.toString();
    }
    @JavascriptInterface public void bgSet(boolean on) {
      runOnUiThread(() -> {
        if (!on) { SyncService.stop(MainActivity.this); notifyBgState(); return; }
        SyncService.setEnabled(MainActivity.this, true);
        if (Build.VERSION.SDK_INT >= 33 && !notifOk()) {
          requestPermissions(new String[] { android.Manifest.permission.POST_NOTIFICATIONS }, REQ_NOTIF);
        } else {
          SyncService.startIfAllowed(MainActivity.this);
          askBatteryOnce();
          notifyBgState();
        }
      });
    }
    /** Notifications about big news and the morning briefing (Worker.java). */
    @JavascriptInterface public boolean mayTell() { return Worker.mayTell(MainActivity.this); }
    @JavascriptInterface public void askTell() { runOnUiThread(() -> { if (Build.VERSION.SDK_INT >= 33 && !notifOk() && !SyncService.prefs(MainActivity.this).getBoolean("asked_tell", false)) { SyncService.prefs(MainActivity.this).edit().putBoolean("asked_tell", true).apply(); requestPermissions(new String[] { android.Manifest.permission.POST_NOTIFICATIONS }, REQ_NOTIF); } else if (!Worker.mayTell(MainActivity.this)) openAppSettings(); }); }
    @JavascriptInterface public void tell(String json) { Worker.tell(MainActivity.this, json); }
    @JavascriptInterface public void quietDone(int no) { Worker w = Worker.busy; if (w != null) w.main.post(() -> w.done(no)); }
    @JavascriptInterface public void bgSettings() { runOnUiThread(MainActivity.this::openAppSettings); }
    @JavascriptInterface public void bgBattery() { runOnUiThread(MainActivity.this::openBatteryPrompt); }
    @JavascriptInterface public void bgAck() {
      SyncService.delivered++;
      if (hidden) SyncService.hiddenDelivered++;
      SyncService.lastDeliveredAt = System.currentTimeMillis();
      android.util.Log.i("NightstandSync", "delivered #" + SyncService.delivered + " hidden=" + hidden);
    }
  }

  @SuppressWarnings("deprecation")
  private static void noFileUrls(WebSettings ws) {
    ws.setAllowFileAccessFromFileURLs(false);
    ws.setAllowUniversalAccessFromFileURLs(false);
  }
  private void hideDialogBars(Window w) {
    if (w == null) return;
    if (Build.VERSION.SDK_INT >= 30) {
      w.setDecorFitsSystemWindows(false);
      WindowManager.LayoutParams lp = w.getAttributes();
      lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS;
      w.setAttributes(lp);
      WindowInsetsController c = w.getInsetsController();
      if (c != null) {
        c.hide(WindowInsets.Type.systemBars());
        c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        int mask = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
        c.setSystemBarsAppearance(darkBars ? 0 : mask, mask);
      }
    } else {
      if (Build.VERSION.SDK_INT >= 28) {
        WindowManager.LayoutParams lp = w.getAttributes();
        lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        w.setAttributes(lp);
      }
      @SuppressWarnings("deprecation") int flags = View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
        | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION;
      if (!darkBars) flags |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
      w.getDecorView().setSystemUiVisibility(flags);
    }
  }
  private int dp(int v) { return Math.round(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, getResources().getDisplayMetrics())); }
  /** Opens a separate locked-down WebView dialog so the owner can sign in to a site with e-mail/password and hand back the loaded page HTML. */
  void openSiteLogin(String cb, String rawUrl) {
    if (isFinishing() || isDestroyed()) { reply(cb, err("cancelled")); return; }
    Uri parsed;
    try {
      parsed = Uri.parse(rawUrl == null ? "" : rawUrl.trim());
      String sch = parsed.getScheme();
      if ("http".equalsIgnoreCase(sch)) parsed = parsed.buildUpon().scheme("https").build();
      if (!"https".equalsIgnoreCase(parsed.getScheme()) || parsed.getHost() == null || parsed.getHost().isEmpty() || HOST.equalsIgnoreCase(parsed.getHost())) {
        reply(cb, err("site")); return;
      }
    } catch (RuntimeException e) { reply(cb, err("site")); return; }
    final String startUrl = parsed.toString();
    if (siteDialog != null) { try { siteDialog.dismiss(); } catch (RuntimeException ignored) {} siteDialog = null; }
    final java.util.concurrent.atomic.AtomicBoolean done = new java.util.concurrent.atomic.AtomicBoolean(false);
    final WebView[] ref = new WebView[1];
    final Dialog dlg = new Dialog(this, android.R.style.Theme_DeviceDefault_NoActionBar_Fullscreen) {
      @SuppressWarnings("deprecation") @Override public void onBackPressed() {
        WebView w = ref[0];
        if (w != null && w.canGoBack()) w.goBack(); else dismiss();
      }
    };
    int barBg = darkBars ? Color.parseColor("#282a2d") : Color.parseColor("#f7f5f0");
    int ink = darkBars ? Color.parseColor("#c9c6bf") : Color.parseColor("#1d1c1a");
    int dim = darkBars ? Color.parseColor("#918e88") : Color.parseColor("#63605a");
    int acc = darkBars ? Color.parseColor("#8fb8d4") : Color.parseColor("#2b5876");
    int line = darkBars ? Color.parseColor("#37393c") : Color.parseColor("#cfccc3");

    LinearLayout box = new LinearLayout(this);
    box.setOrientation(LinearLayout.VERTICAL);
    box.setBackgroundColor(barBg);

    LinearLayout bar = new LinearLayout(this);
    bar.setOrientation(LinearLayout.HORIZONTAL);
    bar.setGravity(Gravity.CENTER_VERTICAL);
    bar.setPadding(dp(8), dp(4), dp(8), dp(4));
    bar.setBackgroundColor(barBg);

    Button closeBtn = new Button(this);
    closeBtn.setText("Close");
    closeBtn.setAllCaps(false);
    closeBtn.setTextColor(ink);
    closeBtn.setBackgroundColor(Color.TRANSPARENT);
    closeBtn.setMinimumHeight(dp(44));
    closeBtn.setOnClickListener(v -> dlg.dismiss());

    View spacer = new View(this);
    Button readBtn = new Button(this);
    readBtn.setText("Read this page");
    readBtn.setAllCaps(false);
    readBtn.setTextColor(acc);
    readBtn.setTypeface(readBtn.getTypeface(), android.graphics.Typeface.BOLD);
    readBtn.setBackgroundColor(Color.TRANSPARENT);
    readBtn.setMinimumHeight(dp(44));

    bar.addView(closeBtn, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, dp(44)));
    bar.addView(spacer, new LinearLayout.LayoutParams(0, 1, 1f));
    bar.addView(readBtn, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, dp(44)));

    TextView hint = new TextView(this);
    hint.setText("Sign in with your e-mail or password. Google does not allow its own sign-in button here.");
    hint.setTextColor(dim);
    hint.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
    hint.setPadding(dp(14), 0, dp(14), dp(8));
    hint.setBackgroundColor(barBg);

    View div = new View(this);
    div.setBackgroundColor(line);

    final WebView sv = new WebView(this);
    ref[0] = sv; siteWeb = sv;
    sv.setBackgroundColor(Color.WHITE);
    WebSettings ws = sv.getSettings();
    ws.setJavaScriptEnabled(true);
    ws.setDomStorageEnabled(true);
    ws.setAllowFileAccess(false);
    ws.setAllowContentAccess(false);
    ws.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
    ws.setGeolocationEnabled(false);
    ws.setSupportMultipleWindows(false);
    ws.setJavaScriptCanOpenWindowsAutomatically(false);
    if (!ua.isEmpty()) ws.setUserAgentString(ua);
    if (Build.VERSION.SDK_INT < 30) noFileUrls(ws);
    try { CookieManager cm = CookieManager.getInstance(); cm.setAcceptCookie(true); cm.setAcceptThirdPartyCookies(sv, false); }
    catch (RuntimeException ignored) {}
    sv.setWebChromeClient(new WebChromeClient());
    sv.setWebViewClient(new WebViewClient() {
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
        Uri u = r.getUrl();
        return u == null || !"https".equalsIgnoreCase(u.getScheme()) || HOST.equalsIgnoreCase(u.getHost());
      }
      @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
        if (done.compareAndSet(false, true)) reply(cb, err("site"));
        dlg.dismiss();
        return true;
      }
    });

    readBtn.setOnClickListener(v -> {
      if (done.get()) return;
      readBtn.setEnabled(false);
      sv.evaluateJavascript("(function(){try{document.body.querySelectorAll('*').forEach(function(e){var c=getComputedStyle(e);if(c.display==='none'||c.visibility==='hidden')e.setAttribute('data-ns-unseen','')});return JSON.stringify({url:location.href,html:document.documentElement.outerHTML})}catch(e){return ''}})()", raw -> {
        if (done.get()) return;
        try {
          if (raw == null || "null".equals(raw)) throw new JSONException("empty");
          Object val = new JSONTokener(raw).nextValue();
          if (!(val instanceof String) || ((String) val).isEmpty()) throw new JSONException("empty");
          JSONObject obj = new JSONObject((String) val);
          String curUrl = obj.optString("url", startUrl);
          String html = obj.optString("html", "");
          if (html.isEmpty()) throw new JSONException("empty");
          byte[] bytes = html.getBytes(StandardCharsets.UTF_8);
          if (bytes.length > 1500000) {
            io.execute(() -> {
              try {
                File f = File.createTempFile("site", ".tmp", getCacheDir());
                try (FileOutputStream o = new FileOutputStream(f)) { o.write(bytes); }
                String key = UUID.randomUUID().toString();
                siteFiles.put(key, f);
                if (done.compareAndSet(false, true)) reply(cb, new JSONObject().put("url", curUrl).put("file", key));
                else { siteFiles.remove(key); f.delete(); }
              } catch (Exception e) {
                if (done.compareAndSet(false, true)) reply(cb, err("article"));
              }
              runOnUiThread(() -> { if (!isDestroyed()) try { dlg.dismiss(); } catch (RuntimeException ignored) {} });
            });
            return;
          }
          if (done.compareAndSet(false, true)) reply(cb, new JSONObject().put("url", curUrl).put("html", html));
          dlg.dismiss();
        } catch (Exception e) {
          if (done.compareAndSet(false, true)) reply(cb, err("article"));
          dlg.dismiss();
        }
      });
    });

    box.addView(bar, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
    box.addView(hint, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
    box.addView(div, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(1)));
    box.addView(sv, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));

    dlg.setContentView(box);
    box.setOnApplyWindowInsetsListener((v, in) -> {
      if (Build.VERSION.SDK_INT >= 30) {
        android.graphics.Insets cut = in.getInsets(WindowInsets.Type.displayCutout());
        android.graphics.Insets ime = in.getInsets(WindowInsets.Type.ime());
        v.setPadding(cut.left, cut.top, cut.right, Math.max(cut.bottom, ime.bottom));
        if (ime.bottom == 0) v.post(() -> hideDialogBars(dlg.getWindow()));
        return WindowInsets.CONSUMED;
      }
      if (Build.VERSION.SDK_INT >= 28) {
        DisplayCutout dc = in.getDisplayCutout();
        int t = dc == null ? 0 : dc.getSafeInsetTop(), r = dc == null ? 0 : dc.getSafeInsetRight(), l = dc == null ? 0 : dc.getSafeInsetLeft(), b = Math.max(dc == null ? 0 : dc.getSafeInsetBottom(), in.getSystemWindowInsetBottom());
        v.setPadding(l, t, r, b);
        return in.consumeSystemWindowInsets();
      }
      v.setPadding(0, 0, 0, in.getSystemWindowInsetBottom());
      return v.onApplyWindowInsets(in);
    });
    if (Build.VERSION.SDK_INT >= 33) {
      dlg.getOnBackInvokedDispatcher().registerOnBackInvokedCallback(android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, () -> {
        if (sv.canGoBack()) sv.goBack(); else dlg.dismiss();
      });
    }
    dlg.setOnShowListener(d -> { hideDialogBars(dlg.getWindow()); box.post(() -> hideDialogBars(dlg.getWindow())); });
    dlg.setOnDismissListener(d -> {
      try { CookieManager.getInstance().flush(); } catch (RuntimeException ignored) {}
      try { box.removeView(sv); sv.stopLoading(); sv.loadUrl("about:blank"); sv.clearHistory(); sv.destroy(); } catch (RuntimeException ignored) {}
      ref[0] = null;
      if (siteWeb == sv) siteWeb = null;
      if (siteDialog == dlg) siteDialog = null;
      if (done.compareAndSet(false, true)) reply(cb, err("cancelled"));
      hideBars(); if (root != null) root.post(this::hideBars);
    });
    siteDialog = dlg;
    Window w = dlg.getWindow();
    if (w != null) {
      w.setLayout(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT);
      w.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);
    }
    dlg.show();
    hideDialogBars(w);
    sv.loadUrl(startUrl);
  }
}
