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
  WebView web; android.widget.FrameLayout root;
  final ExecutorService io = Executors.newSingleThreadExecutor();
  final Map<String, File> parts = new ConcurrentHashMap<>();
  String pickCb; Uri viewed; boolean ready;

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    web = new WebView(this);
    web.setBackgroundColor(Color.parseColor("#eceae4"));
    root = new android.widget.FrameLayout(this); root.setBackgroundColor(Color.parseColor("#eceae4")); root.addView(web); setContentView(root);
    root.setOnApplyWindowInsetsListener((v, in) -> { // keep clear of the status bar, navigation bar and keyboard
      if (android.os.Build.VERSION.SDK_INT >= 30) { android.graphics.Insets i = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime()); ((View) v).setPadding(i.left, i.top, i.right, i.bottom); return WindowInsets.CONSUMED; }
      return v.onApplyWindowInsets(in);
    });
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setAllowFileAccess(false); s.setAllowContentAccess(false); s.setTextZoom(100);
    web.addJavascriptInterface(new Bridge(), "Native");
    web.setWebChromeClient(new WebChromeClient());
    web.setWebViewClient(new WebViewClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return HOST.equals(r.getUrl().getHost()) ? serve(r.getUrl()) : null; }
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
        if (HOST.equals(r.getUrl().getHost())) return false;
        if ("https".equals(r.getUrl().getScheme())) try { startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl())); } catch (ActivityNotFoundException e) { /* no browser */ }
        return true;
      }
    });
    onNewIntent(getIntent());
    web.loadUrl(HOME);
  }
  @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); if (i != null && Intent.ACTION_VIEW.equals(i.getAction()) && i.getData() != null && "content".equals(i.getData().getScheme())) { viewed = i.getData(); keep(i.getData(), i.getFlags()); sendViewed(); } }
  void sendViewed() { if (!ready || viewed == null) return; final Uri u = viewed; viewed = null; io.execute(() -> js("window.__view(" + meta(u) + ")")); }
  @Override public void onBackPressed() { web.evaluateJavascript("window.__back?window.__back():false", r -> { if (!"true".equals(r)) moveTaskToBack(true); }); }
  void js(String code) { runOnUiThread(() -> web.evaluateJavascript(code, null)); }
  void reply(String cb, Object o) { js("window.__cb(" + JSONObject.quote(cb) + "," + o + ")"); }
  static JSONObject err(String m) { JSONObject o = new JSONObject(); try { o.put("err", m); } catch (JSONException e) { /* cannot happen */ } return o; }

  WebResourceResponse serve(Uri u) {
    String p = u.getPath() == null ? "/" : u.getPath();
    try {
      if (p.equals("/_file")) {
        Uri f = Uri.parse(u.getQueryParameter("u")); if (!"content".equals(f.getScheme())) throw new IOException("not a document");
        byte[] a = read(f); Map<String, String> h = new HashMap<>(); h.put("X-Sha", sha(a)); h.put("Cache-Control", "no-store");
        return new WebResourceResponse("application/pdf", null, 200, "OK", h, new ByteArrayInputStream(a));
      }
      String t = p.endsWith(".html") ? "text/html" : p.endsWith(".js") ? "text/javascript" : p.endsWith(".json") ? "application/json" : p.endsWith(".woff2") ? "font/woff2" : "text/plain";
      return new WebResourceResponse(t, "font/woff2".equals(t) ? null : "utf-8", getAssets().open("www" + p));
    } catch (Exception e) {
      Map<String, String> h = new HashMap<>(); h.put("X-Err", e instanceof SecurityException ? "permission" : "read");
      return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", h, new ByteArrayInputStream(new byte[0]));
    }
  }
  static byte[] all(InputStream in) throws IOException { try (InputStream s = in) { ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[65536]; int n; while ((n = s.read(b)) > 0) o.write(b, 0, n); return o.toByteArray(); } }
  byte[] read(Uri u) throws IOException { InputStream in = getContentResolver().openInputStream(u); if (in == null) throw new IOException("no data"); return all(in); }
  static String sha(byte[] a) { try { StringBuilder s = new StringBuilder(); for (byte x : MessageDigest.getInstance("SHA-256").digest(a)) s.append(String.format("%02x", x)); return s.toString(); } catch (Exception e) { return ""; } }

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
  void walk(Uri tree, String id, int depth, JSONArray out) throws JSONException {
    if (depth > 6 || out.length() >= 2000) return; List<String> dirs = new ArrayList<>();
    try (Cursor c = getContentResolver().query(DocumentsContract.buildChildDocumentsUriUsingTree(tree, id), new String[] {Document.COLUMN_DOCUMENT_ID, Document.COLUMN_DISPLAY_NAME, Document.COLUMN_MIME_TYPE, Document.COLUMN_SIZE, Document.COLUMN_LAST_MODIFIED}, null, null, null)) {
      while (c != null && c.moveToNext()) {
        String m = c.getString(2), name = c.getString(1);
        if (Document.MIME_TYPE_DIR.equals(m)) dirs.add(c.getString(0));
        else if ("application/pdf".equals(m) || (name != null && name.toLowerCase(Locale.ROOT).endsWith(".pdf"))) out.put(new JSONObject().put("uri", DocumentsContract.buildDocumentUriUsingTree(tree, c.getString(0)).toString()).put("name", name).put("size", c.getLong(3)).put("mod", c.getLong(4)));
      }
    }
    for (String d : dirs) walk(tree, d, depth + 1, out);
  }

  @Override protected void onActivityResult(int req, int res, Intent d) {
    final String cb = pickCb; pickCb = null; if (cb == null) return;
    if (res != RESULT_OK || d == null) { reply(cb, new JSONArray()); return; }
    final List<Uri> us = new ArrayList<>(); if (d.getClipData() != null) for (int i = 0; i < d.getClipData().getItemCount(); i++) us.add(d.getClipData().getItemAt(i).getUri()); else if (d.getData() != null) us.add(d.getData());
    for (Uri u : us) keep(u, d.getFlags());
    io.execute(() -> {
      JSONArray a = new JSONArray();
      for (Uri u : us) if (req == TREE) { JSONObject o = new JSONObject(); try { o.put("uri", u.toString()); String n = DocumentsContract.getTreeDocumentId(u); JSONObject m = meta(DocumentsContract.buildDocumentUriUsingTree(u, n)); o.put("name", "Document.pdf".equals(m.optString("name")) ? "Folder" : m.optString("name")); o.put("place", m.optString("place")); } catch (Exception e) { continue; } a.put(o); } else a.put(meta(u));
      reply(cb, a);
    });
  }

  class Bridge {
    @JavascriptInterface public void ready() { runOnUiThread(() -> { ready = true; sendViewed(); }); }
    @JavascriptInterface public void pick(String cb, boolean folder) {
      runOnUiThread(() -> {
        Intent i = folder ? new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE) : new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/pdf").putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
        pickCb = cb; try { startActivityForResult(i, folder ? TREE : PICK); } catch (ActivityNotFoundException e) { pickCb = null; reply(cb, err("No file picker on this phone")); }
      });
    }
    @JavascriptInterface public void list(String cb, String tree) { io.execute(() -> { try { Uri t = Uri.parse(tree); JSONArray a = new JSONArray(); walk(t, DocumentsContract.getTreeDocumentId(t), 0, a); reply(cb, a); } catch (Exception e) { reply(cb, err("This folder can no longer be read. Add it again.")); } }); }
    @JavascriptInterface public void info(String cb, String uri) { io.execute(() -> reply(cb, meta(Uri.parse(uri)))); }
    @JavascriptInterface public void part(String key, String b64) throws IOException {
      File f = parts.computeIfAbsent(key, k -> new File(getCacheDir(), "w" + Math.abs(k.hashCode()) + ".tmp"));
      try (FileOutputStream o = new FileOutputStream(f, true)) { o.write(Base64.decode(b64, Base64.NO_WRAP)); }
    }
    /** Overwrites a document. Refuses if it changed since the app read it; keeps the old bytes and puts them back if the write fails. */
    @JavascriptInterface public void write(String cb, String key, String uri, String known) {
      io.execute(() -> {
        File f = parts.remove(key); Uri u = Uri.parse(uri);
        try {
          byte[] now = all(new FileInputStream(f)); if (now.length < 100 || now[0] != '%' || now[1] != 'P') throw new IOException("bad output");
          byte[] old = read(u); if (!sha(old).equals(known)) { reply(cb, err("changed")); return; }
          File dir = new File(getFilesDir(), "previous"); dir.mkdirs(); File bak = new File(dir, sha(uri.getBytes("UTF-8")).substring(0, 24) + ".pdf"); try (FileOutputStream o = new FileOutputStream(bak)) { o.write(old); }
          try { put(u, now); } catch (Exception e) { try { put(u, old); } catch (Exception g) { /* the old bytes stay in previous/ */ } throw e; }
          JSONObject m = meta(u); m.put("sha", sha(now)); reply(cb, m);
        } catch (SecurityException e) { reply(cb, err("readonly")); } catch (Exception e) { reply(cb, err(String.valueOf(e.getMessage()))); } finally { if (f != null) f.delete(); }
      });
    }
    void put(Uri u, byte[] a) throws IOException { try (OutputStream o = getContentResolver().openOutputStream(u, "wt")) { if (o == null) throw new IOException("cannot write"); o.write(a); o.flush(); } }
    @JavascriptInterface public void bars(String color, boolean dark) { runOnUiThread(() -> { int c = Color.parseColor(color); getWindow().setStatusBarColor(c); getWindow().setNavigationBarColor(c); web.setBackgroundColor(c); root.setBackgroundColor(c); getWindow().getDecorView().setSystemUiVisibility(dark ? 0 : View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR); }); }
    @JavascriptInterface public void share(String title, String text) { runOnUiThread(() -> startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_SUBJECT, title).putExtra(Intent.EXTRA_TEXT, text), "Share notes"))); }
    @JavascriptInterface public void copy(String text) { runOnUiThread(() -> ((ClipboardManager) getSystemService(CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("Nightstand", text))); }
  }
}
