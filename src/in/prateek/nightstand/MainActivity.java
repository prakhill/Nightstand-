package in.prateek.nightstand;

import android.app.Activity;
import android.content.*;
import android.content.res.Configuration;
import android.database.Cursor;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.provider.DocumentsContract;
import android.provider.DocumentsContract.Document;
import android.provider.OpenableColumns;
import android.util.Base64;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.*;
import java.io.*;
import java.security.MessageDigest;
import java.util.*;
import java.util.concurrent.*;
import org.json.*;

/** Shows the reader (assets/www) and gives it Android's file access: pick, read and overwrite PDFs in Drive, OneDrive or phone storage. */
public class MainActivity extends Activity {
  static final String HOST = "appassets.androidplatform.net", HOME = "https://" + HOST + "/index.html";
  static final int PICK = 1, TREE = 2;
  static final Object FILE = new Object(); // one reader or writer at a time, so a half-written PDF is never read
  WebView web; android.widget.FrameLayout root;
  final ExecutorService io = Executors.newSingleThreadExecutor();
  final Map<String, File> parts = new ConcurrentHashMap<>();
  android.net.ConnectivityManager.NetworkCallback net;
  String pickCb; final Deque<Uri> viewed = new ArrayDeque<>(); String link, ua = ""; String note, folder; boolean ready; Drive drive;
  android.speech.tts.TextToSpeech tts; boolean ttsOk; String nextId, nextText; float nextRate;

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b); drive = new Drive(this);
    File[] old = getCacheDir().listFiles((d, n) -> n.endsWith(".tmp")); if (old != null) for (File f : old) f.delete(); // left by a run that was cut short
    web = new Page(this);
    web.setBackgroundColor(Color.parseColor("#eceae4"));
    root = new android.widget.FrameLayout(this); root.setBackgroundColor(Color.parseColor("#eceae4")); root.addView(web); setContentView(root);
    root.setOnApplyWindowInsetsListener((v, in) -> { // keep clear of the status bar, navigation bar and keyboard
      if (android.os.Build.VERSION.SDK_INT >= 30) { android.graphics.Insets i = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime()); ((View) v).setPadding(i.left, i.top, i.right, i.bottom); return WindowInsets.CONSUMED; }
      return v.onApplyWindowInsets(in);
    });
    WebSettings s = web.getSettings();
    s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW); s.setGeolocationEnabled(false); s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setAllowFileAccess(false); s.setAllowContentAccess(false); s.setTextZoom(100); ua = String.valueOf(s.getUserAgentString()).replace("; wv", "");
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
    try { // tell the reader when the internet is back, so waiting changes go out
      ((android.net.ConnectivityManager) getSystemService(CONNECTIVITY_SERVICE)).registerDefaultNetworkCallback(net = new android.net.ConnectivityManager.NetworkCallback() { @Override public void onAvailable(android.net.Network n) { js("window.__online&&__online()"); } });
    } catch (RuntimeException e) { net = null; }
    onNewIntent(getIntent());
    web.loadUrl(HOME);
  }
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

  @Override protected void onNewIntent(Intent i) {
    super.onNewIntent(i); if (i == null || (i.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return; Uri d = i.getData();
    Uri u = Intent.ACTION_SEND.equals(i.getAction()) ? (Uri) i.getParcelableExtra(Intent.EXTRA_STREAM) : Intent.ACTION_VIEW.equals(i.getAction()) ? d : null;
    List<Uri> l = new ArrayList<>(); if (u != null) l.add(u); if (Intent.ACTION_SEND_MULTIPLE.equals(i.getAction())) { ArrayList<Uri> m = i.getParcelableArrayListExtra(Intent.EXTRA_STREAM); if (m != null) l.addAll(m); }
    boolean any = false; for (Uri x : l) if (x != null && "content".equals(x.getScheme()) && !getPackageName().equals(x.getAuthority())) { viewed.add(x); keep(x, i.getFlags()); any = true; }
    CharSequence t = u == null && Intent.ACTION_SEND.equals(i.getAction()) ? i.getCharSequenceExtra(Intent.EXTRA_TEXT) : null; if (t != null) { link = t.length() > 20000 ? t.subSequence(0, 20000).toString() : t.toString(); any = true; } // an article shared from the browser
    if (any) { setIntent(new Intent(Intent.ACTION_MAIN)); sendViewed(); }
  }
  @Override protected void onDestroy() { if (net != null) try { ((android.net.ConnectivityManager) getSystemService(CONNECTIVITY_SERVICE)).unregisterNetworkCallback(net); } catch (RuntimeException e) { /* already gone */ } if (tts != null) tts.shutdown(); super.onDestroy(); }
  void connected(String token, String e) { note = e == null ? "" : e; sendViewed(); }
  void sendViewed() {
    if (!ready) return; if (note != null) { js("window.__signedIn(" + JSONObject.quote(note) + ")"); note = null; }
    if (link != null) { js("window.__link(" + JSONObject.quote(link) + ")"); link = null; }
    final List<Uri> l = new ArrayList<>(viewed); viewed.clear(); if (l.size() == 1) io.execute(() -> js("window.__view(" + meta(l.get(0)) + ")")); else if (!l.isEmpty()) io.execute(() -> { JSONArray a = new JSONArray(); for (Uri u : l) a.put(meta(u)); js("window.__many(" + a + ")"); });
  }
  @Override public void onBackPressed() { web.evaluateJavascript("window.__back?window.__back():false", r -> { if (!"true".equals(r)) moveTaskToBack(true); }); }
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
      if (p.equals("/_web")) return page(u.getQueryParameter("u"));
      String t = p.endsWith(".html") ? "text/html" : p.endsWith(".js") ? "text/javascript" : p.endsWith(".json") ? "application/json" : p.endsWith(".woff2") ? "font/woff2" : p.endsWith(".wasm") ? "application/wasm" : p.endsWith("traineddata") ? "application/octet-stream" : "text/plain";
      return new WebResourceResponse(t, t.startsWith("text/") || t.endsWith("json") ? "utf-8" : null, getAssets().open("www" + p));
    } catch (Exception | OutOfMemoryError e) {
      android.util.Log.w("Nightstand", "could not serve a file: " + e.getClass().getName()); // the kind of error only, never the file's name
      Map<String, String> h = new HashMap<>(); h.put("X-Err", p.equals("/_web") ? (e instanceof FileNotFoundException ? "site" : "web") : e instanceof SecurityException ? "permission" : "read");
      return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", h, new ByteArrayInputStream(new byte[0]));
    }
  }
  /** Fetches a web page or picture for an article. Only over https and only from the internet, never from this phone or the home network. Sent without cookies. */
  WebResourceResponse page(String s) throws IOException {
    java.net.URL u = new java.net.URL(s);
    for (int hop = 0; hop < 8; hop++) {
      if ("http".equals(u.getProtocol())) u = new java.net.URL("https", u.getHost(), u.getFile()); if (!"https".equals(u.getProtocol())) throw new IOException("not a web page");
      for (java.net.InetAddress a : java.net.InetAddress.getAllByName(u.getHost())) if (a.isLoopbackAddress() || a.isAnyLocalAddress() || a.isLinkLocalAddress() || a.isSiteLocalAddress() || a.isMulticastAddress() || (a instanceof java.net.Inet6Address && (a.getAddress()[0] & 0xfe) == 0xfc)) throw new IOException("not on the internet");
      java.net.HttpURLConnection c = (java.net.HttpURLConnection) u.openConnection();
      try {
        c.setInstanceFollowRedirects(false); c.setConnectTimeout(12000); c.setReadTimeout(15000); c.setRequestProperty("User-Agent", ua); c.setRequestProperty("Accept", "text/html,application/xhtml+xml,application/pdf,image/webp,image/png,image/jpeg,*/*;q=0.5"); c.setRequestProperty("Accept-Language", Locale.getDefault().toLanguageTag() + ",en;q=0.7");
        int code = c.getResponseCode(); String to = c.getHeaderField("Location"); if (code >= 300 && code < 400 && to != null) { u = new java.net.URL(u, to); continue; } if (code != 200) throw new FileNotFoundException("answer " + code);
        ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[65536]; int n; try (InputStream in = c.getInputStream()) { while ((n = in.read(b)) > 0) { o.write(b, 0, n); if (o.size() > 40000000) throw new IOException("too big"); } }
        Map<String, String> h = new HashMap<>(); h.put("Cache-Control", "no-store"); h.put("X-Content-Type-Options", "nosniff"); h.put("X-Url", u.toExternalForm()); h.put("X-Type", String.valueOf(c.getContentType()));
        return new WebResourceResponse("application/octet-stream", null, 200, "OK", h, new ByteArrayInputStream(o.toByteArray())); // never as a page: nothing in it can run
      } finally { c.disconnect(); }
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
      o.put("write", canWrite(u, fl)); String a = String.valueOf(u.getAuthority());
      o.put("place", a.contains("google.android.apps.docs") ? "Google Drive" : a.contains("skydrive") || a.contains("onedrive") ? "OneDrive" : "this phone");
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
    if (req == Drive.ASK) { drive.answered(res, d, this::connected); return; }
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

  class Bridge {
    @JavascriptInterface public void ready() { runOnUiThread(() -> { ready = true; sendViewed(); if (folder != null) { js(folder); folder = null; } }); }
    @JavascriptInterface public void pick(String cb, boolean folder) {
      runOnUiThread(() -> {
        Intent i = folder ? new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE) : new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*").putExtra(Intent.EXTRA_MIME_TYPES, new String[] {"application/pdf", "application/epub+zip", "text/plain", "text/markdown", "application/zip", "application/x-zip-compressed"}).putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
        // start where the last PDF came from, else in Downloads: files under "Recent" are read-only
        String last = getPreferences(MODE_PRIVATE).getString("last", "content://com.android.externalstorage.documents/document/primary%3ADownload");
        i.putExtra(DocumentsContract.EXTRA_INITIAL_URI, Uri.parse(last));
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
        pickCb = cb; try { startActivityForResult(i, folder ? TREE : PICK); } catch (ActivityNotFoundException e) { pickCb = null; reply(cb, err("No file picker on this phone")); }
      });
    }
    @JavascriptInterface public void list(String cb, String tree) { io.execute(() -> { try { Uri t = Uri.parse(tree); JSONArray a = new JSONArray(); String top = DocumentsContract.getTreeDocumentId(t); walk(t, top, top.substring(Math.max(top.lastIndexOf('/'), top.lastIndexOf(':')) + 1), 0, a); reply(cb, a); } catch (Exception e) { reply(cb, err("This folder can no longer be read. Add it again.")); } }); }
    @JavascriptInterface public void info(String cb, String uri) { io.execute(() -> reply(cb, meta(Uri.parse(uri)))); }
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
          File dir = new File(getFilesDir(), "previous"); dir.mkdirs(); File bak = new File(dir, hex(MessageDigest.getInstance("SHA-256").digest(uri.getBytes("UTF-8"))).substring(0, 24) + ".pdf"), tmp = new File(dir, "now.tmp");
          if (!MainActivity.copy(open(u), new FileOutputStream(tmp)).equals(known)) { tmp.delete(); reply(cb, err("changed")); return; }
          if (!tmp.renameTo(bak)) throw new IOException("no room for a safety copy"); String sum;
          try { sum = put(u, f); } catch (Exception e) { try { put(u, bak); } catch (Exception g) { /* the old bytes stay in previous/ */ } throw e; }
          JSONObject m = meta(u); m.put("sha", sum); reply(cb, m);
        } catch (SecurityException e) { reply(cb, err("readonly")); } catch (Exception | OutOfMemoryError e) { reply(cb, err(String.valueOf(e.getMessage()))); } finally { if (f != null) f.delete(); } }
      });
    }
    String put(Uri u, File a) throws IOException { // cloud apps differ in which "replace everything" mode they accept
      try { return put(u, a, "wt"); } catch (SecurityException e) { throw e; } catch (Exception e) { return put(u, a, "rwt"); }
    }
    String put(Uri u, File a, String mode) throws IOException { OutputStream o = getContentResolver().openOutputStream(u, mode); if (o == null) throw new IOException("cannot write"); return MainActivity.copy(new FileInputStream(a), o); }
    @JavascriptInterface public boolean linked() { return drive.linked(); }
    @JavascriptInterface public void signIn() { runOnUiThread(() -> drive.connect(MainActivity.this::connected)); }
    @JavascriptInterface public void signOut() { runOnUiThread(drive::forget); }
    @JavascriptInterface public void token(String cb, boolean stale) { runOnUiThread(() -> drive.token(stale, (t, e) -> { try { reply(cb, e != null ? err(e) : new JSONObject().put("t", t).put("until", System.currentTimeMillis() + 240000)); } catch (JSONException x) { reply(cb, err("auth")); } })); }
    /** Reads one sentence aloud, then calls __spoke(id, ok). */
    @JavascriptInterface public void speak(String id, String text, float rate) { runOnUiThread(() -> {
      nextId = id; nextText = text; nextRate = rate; if (tts != null) { if (ttsOk) say(id, text, rate); return; } // still starting: the newest sentence is said when it is ready
      tts = new android.speech.tts.TextToSpeech(MainActivity.this, st -> runOnUiThread(() -> {
        ttsOk = st == android.speech.tts.TextToSpeech.SUCCESS; if (!ttsOk) { if (tts != null) tts.shutdown(); tts = null; spoke(nextId, false); return; }
        tts.setOnUtteranceProgressListener(new android.speech.tts.UtteranceProgressListener() { @Override public void onStart(String i) {} @Override public void onDone(String i) { spoke(i, true); } @Override public void onError(String i) { spoke(i, false); } });
        if (nextId != null) say(nextId, nextText, nextRate);
      }));
    }); }
    void say(String id, String text, float rate) { tts.setSpeechRate(rate); if (tts.speak(text, android.speech.tts.TextToSpeech.QUEUE_FLUSH, null, id) != android.speech.tts.TextToSpeech.SUCCESS) spoke(id, false); }
    void spoke(String id, boolean ok) { js("window.__spoke&&__spoke(" + JSONObject.quote(id) + "," + ok + ")"); }
    @JavascriptInterface public void hush() { runOnUiThread(() -> { nextId = null; if (tts != null && ttsOk) tts.stop(); }); }
    @JavascriptInterface public void awake(boolean on) { runOnUiThread(() -> { if (on) getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else getWindow().clearFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); }); }
    @JavascriptInterface public void bars(String color, boolean dark) { runOnUiThread(() -> { int c = Color.parseColor(color); getWindow().setStatusBarColor(c); getWindow().setNavigationBarColor(c); web.setBackgroundColor(c); root.setBackgroundColor(c); getWindow().getDecorView().setSystemUiVisibility(dark ? 0 : View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR); }); }
    @JavascriptInterface public void share(String title, String text) { runOnUiThread(() -> startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_SUBJECT, title).putExtra(Intent.EXTRA_TEXT, text), "Share notes"))); }
    @JavascriptInterface public void copy(String text) { runOnUiThread(() -> ((ClipboardManager) getSystemService(CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("Nightstand", text))); }
  }
}
