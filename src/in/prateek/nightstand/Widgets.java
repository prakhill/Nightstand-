package in.prateek.nightstand;

import android.annotation.TargetApi;
import android.app.PendingIntent;
import android.appwidget.*;
import android.content.*;
import android.graphics.*;
import android.os.*;
import android.util.Log;
import android.view.View;
import android.widget.RemoteViews;
import java.io.*;
import java.util.*;
import org.json.*;

/** Three home screen widgets (Android 12 and newer): what is being read, reading numbers, and today's news and lessons. The reader page hands over what they show; the tabs work without opening the app. */
@TargetApi(31)
public class Widgets {
  static final String TAB = "in.prateek.nightstand.W_TAB";
  static final Class<?>[] ALL = {Read.class, Stats.class, Today.class};

  static SharedPreferences prefs(Context c) { return c.getSharedPreferences("widgets", Context.MODE_PRIVATE); }
  static File cover(Context c, String id) { return new File(new File(c.getFilesDir(), "wcov"), Integer.toHexString(id.hashCode()) + "_" + id.length() + ".webp"); }

  /** New contents from the page. */
  static void put(Context c, String json) { if (Build.VERSION.SDK_INT < 31) return; if (json.equals(prefs(c).getString("data", ""))) return; prefs(c).edit().putString("data", json).apply(); all(c); }
  static void hide(Context c, boolean on) { if (Build.VERSION.SDK_INT < 31) return; prefs(c).edit().putBoolean("hide", on).apply(); all(c); }
  static boolean any(Context c) { if (Build.VERSION.SDK_INT < 31) return false; AppWidgetManager m = AppWidgetManager.getInstance(c); if (m == null) return false; for (Class<?> k : ALL) if (m.getAppWidgetIds(new ComponentName(c, k)).length > 0) return true; return false; }
  static void all(Context c) {
    AppWidgetManager m = AppWidgetManager.getInstance(c); if (m == null) return;
    for (Class<?> k : ALL) for (int id : m.getAppWidgetIds(new ComponentName(c, k))) draw(c, m, k, id);
  }
  static void draw(Context c, AppWidgetManager m, Class<?> k, int id) {
    try { m.updateAppWidget(id, k == Read.class ? read(c, id) : k == Stats.class ? stats(c, id) : today(c, id)); }
    catch (RuntimeException e) { Log.w("Nightstand", "widget: " + e.getClass().getName()); }
  }

  public static class Base extends AppWidgetProvider {
    @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) { for (int id : ids) draw(c, m, getClass(), id); }
    @Override public void onDeleted(Context c, int[] ids) { SharedPreferences.Editor e = prefs(c).edit(); for (int id : ids) e.remove("tab" + id); e.apply(); }
    @Override public void onReceive(Context c, Intent i) {
      if (!TAB.equals(i.getAction())) { super.onReceive(c, i); return; }
      int id = i.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, 0); if (id == 0) return;
      prefs(c).edit().putInt("tab" + id, i.getIntExtra("tab", 0)).commit(); draw(c, AppWidgetManager.getInstance(c), getClass(), id);
    }
  }
  public static class Read extends Base {}
  public static class Stats extends Base {}
  public static class Today extends Base {}

  static JSONObject data(Context c) { try { return new JSONObject(prefs(c).getString("data", "{}")); } catch (JSONException e) { return new JSONObject(); } }
  static boolean hidden(Context c) { return prefs(c).getBoolean("hide", false); }
  static int tab(Context c, int id) { return prefs(c).getInt("tab" + id, 0); }
  /** Opens the app at a place: book:…, news:…, lesson:…, news, stats, course, ask, voice. */
  static PendingIntent go(Context c, String where, int flags) {
    Intent i = new Intent(c, MainActivity.class).setAction(Intent.ACTION_MAIN).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); if (where != null) { i.putExtra("open", where); i.setIdentifier("w:" + where); } else i.setIdentifier("w:list");
    return PendingIntent.getActivity(c, 0, i, PendingIntent.FLAG_UPDATE_CURRENT | flags);
  }
  static void tabs(Context c, RemoteViews v, Class<?> k, int id, int n) {
    int[] t = {R.id.tab0, R.id.tab1, R.id.tab2}; int on = tab(c, id);
    for (int i = 0; i < n; i++) {
      v.setInt(t[i], "setBackgroundResource", i == on ? R.drawable.w_on : R.drawable.w_off); v.setColor(t[i], "setTextColor", i == on ? R.color.w_onkey : R.color.w_ink);
      Intent x = new Intent(c, k).setAction(TAB).putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id).putExtra("tab", i).setIdentifier(id + "/" + i);
      v.setOnClickPendingIntent(t[i], PendingIntent.getBroadcast(c, 0, x, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
    }
  }
  static void list(Context c, RemoteViews v, List<String[]> rows, String none, boolean pics) { // each: where, name, line under it, percent or ""
    RemoteViews.RemoteCollectionItems.Builder b = new RemoteViews.RemoteCollectionItems.Builder().setHasStableIds(true).setViewTypeCount(1);
    for (String[] r : rows) {
      RemoteViews x = new RemoteViews(c.getPackageName(), R.layout.w_row); x.setTextViewText(R.id.name, r[1]); x.setTextViewText(R.id.sub, r[2]); x.setViewVisibility(R.id.sub, r[2].isEmpty() ? View.GONE : View.VISIBLE);
      x.setViewVisibility(R.id.pct, r[3].isEmpty() ? View.GONE : View.VISIBLE); if (!r[3].isEmpty()) x.setProgressBar(R.id.pct, 100, Integer.parseInt(r[3]), false);
      x.setViewVisibility(R.id.pic, pics ? View.VISIBLE : View.GONE);
      if (pics) { Bitmap p = null; File f = cover(c, r[0].substring(r[0].indexOf(':') + 1)); if (f.exists()) { BitmapFactory.Options half = new BitmapFactory.Options(); half.inPreferredConfig = Bitmap.Config.RGB_565; p = BitmapFactory.decodeFile(f.getPath(), half); } /* twenty of them must fit in one message to the home screen */ if (p != null) x.setImageViewBitmap(R.id.pic, p); else x.setImageViewResource(R.id.pic, R.drawable.ic_sync); }
      x.setOnClickFillInIntent(R.id.row, new Intent().putExtra("open", r[0])); b.addItem(r[0].hashCode(), x);
    }
    v.setRemoteAdapter(R.id.list, b.build()); v.setEmptyView(R.id.list, R.id.empty); v.setTextViewText(R.id.empty, none);
    v.setPendingIntentTemplate(R.id.list, go(c, null, PendingIntent.FLAG_MUTABLE)); // filled in with the row that is tapped; the app itself is named, nobody else can get it
  }
  static final String LOCKED = "Nightstand is locked, so your titles stay hidden here.";

  /** Today's headlines alone, fetched while the app was closed. */
  static void headlines(Context c, String list) { if (Build.VERSION.SDK_INT < 31 || !any(c) || list.length() > 100000) return; try { JSONArray l = new JSONArray(list); if (l.length() == 0) return; JSONObject o = data(c); o.put("news", l); put(c, o.toString()); } catch (JSONException e) { /* the old ones stay */ } }

  static RemoteViews read(Context c, int id) {
    RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.w_read); int on = tab(c, id); List<String[]> l = new ArrayList<>(); JSONArray a = data(c).optJSONArray("read");
    if (!hidden(c)) for (int i = 0; a != null && i < a.length() && l.size() < 20; i++) { JSONObject o = a.optJSONObject(i); if (o == null || (on == 1 && o.optInt("a") == 1) || (on == 2 && o.optInt("a") == 0)) continue; int p = o.optInt("p"); l.add(new String[] {"book:" + o.optString("id"), o.optString("t"), p + "% read", String.valueOf(p)}); }
    tabs(c, v, Read.class, id, 3); v.setOnClickPendingIntent(R.id.title, go(c, "home", PendingIntent.FLAG_IMMUTABLE));
    list(c, v, l, hidden(c) ? LOCKED : on == 2 ? "No article is open." : "Open a book in Nightstand and it shows up here.", true); return v;
  }
  static RemoteViews today(Context c, int id) {
    RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.w_today); int on = tab(c, id); List<String[]> l = new ArrayList<>(); JSONArray a = data(c).optJSONArray(on == 0 ? "news" : "learn");
    if (!hidden(c)) for (int i = 0; a != null && i < a.length() && l.size() < 20; i++) { JSONObject o = a.optJSONObject(i); if (o != null) l.add(new String[] {(on == 0 ? "news:" : "lesson:") + o.optString("id"), o.optString("t"), o.optString("s"), ""}); }
    tabs(c, v, Today.class, id, 2); v.setOnClickPendingIntent(R.id.ask, go(c, "ask", PendingIntent.FLAG_IMMUTABLE)); v.setOnClickPendingIntent(R.id.mic, go(c, "voice", PendingIntent.FLAG_IMMUTABLE));
    list(c, v, l, hidden(c) ? LOCKED : on == 0 ? "Open News in Nightstand once and today’s headlines show up here." : "Open the course once and your next lessons show up here.", false); return v;
  }
  static String span(int n) { return String.format(new Locale("en", "IN"), "%,d", n) + (n == 1 ? " page" : " pages"); }
  static String key(Calendar d) { return String.format(Locale.ROOT, "%04d-%02d-%02d", d.get(Calendar.YEAR), d.get(Calendar.MONTH) + 1, d.get(Calendar.DAY_OF_MONTH)); }
  /** The pages of the last n days, oldest first: worked out from the dates, so that it is right even when the app has not been opened since yesterday. */
  static int[] last(JSONObject days, int n, Calendar now) { int[] r = new int[n]; Calendar d = (Calendar) now.clone(); for (int i = n - 1; i >= 0; i--) { r[i] = days.optInt(key(d)); d.add(Calendar.DAY_OF_MONTH, -1); } return r; }
  static RemoteViews stats(Context c, int id) {
    RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.w_stats); int on = tab(c, id); JSONObject o = data(c), days = o.optJSONObject("days"), was = o.optJSONObject("old"); if (was == null) was = new JSONObject(); if (days == null) days = new JSONObject(); if (!"pages".equals(o.optString("u"))) { was = days; days = new JSONObject(); } // handed over by a version that counted minutes: the days still count, the numbers do not
    if (hidden(c)) { v.setTextViewText(R.id.big, "Locked"); v.setTextViewText(R.id.small, "Your numbers stay hidden here."); v.setViewVisibility(R.id.goal, View.GONE); v.setImageViewBitmap(R.id.bars, bars(new int[7])); v.setContentDescription(R.id.bars, ""); tabs(c, v, Stats.class, id, 3); v.setOnClickPendingIntent(R.id.title, go(c, "stats", PendingIntent.FLAG_IMMUTABLE)); v.setOnClickPendingIntent(R.id.open, go(c, "stats", PendingIntent.FLAG_IMMUTABLE)); return v; }
    int[] m = last(days, 60, Calendar.getInstance()), w = last(was, 60, Calendar.getInstance()); int today = m[59], week = 0, before = 0, month = 0, read = 0, row = 0; for (int i = 0; i < 60; i++) { if (i >= 53) week += m[i]; else if (i >= 46) before += m[i]; if (i >= 30) { month += m[i]; if (m[i] > 0 || w[i] > 0) read++; } }
    for (int i = today > 0 || w[59] > 0 ? 59 : 58; i >= 0 && (m[i] > 0 || w[i] > 0); i--) row++; if (row >= 59) row = Math.max(row, o.optInt("row"));
    JSONObject gs = o.optJSONObject("goals"); JSONArray g = gs == null ? null : gs.optJSONArray(on == 2 ? "month" : "week"); int goal = g == null ? 0 : g.optInt(1), got = g == null ? 0 : g.optInt(0), done = o.optInt("done"); String aim = goal > 0 ? " · " + got + " of " + goal + (goal == 1 ? " book" : " books") : ""; String streak = row > 1 ? row + " days in a row" : row == 1 ? "1 day in a row" : "Read a little to start a streak";
    v.setTextViewText(R.id.big, span(on == 0 ? today : on == 1 ? week : month));
    v.setTextViewText(R.id.small, on == 0 ? streak : on == 1 ? "Last 7 days · " + (before > 0 ? span(before) + " the week before" : streak) + aim : "Last 30 days · read on " + read + (read == 1 ? " day" : " days") + (goal > 0 ? aim : done > 0 ? " · " + done + (done == 1 ? " book" : " books") + " finished in all" : ""));
    v.setViewVisibility(R.id.goal, on > 0 && goal > 0 ? View.VISIBLE : View.GONE); v.setProgressBar(R.id.goal, Math.max(1, goal), Math.min(goal, got), false);
    int[] show = on == 2 ? Arrays.copyOfRange(m, 30, 60) : Arrays.copyOfRange(m, 53, 60); v.setImageViewBitmap(R.id.bars, bars(show)); v.setContentDescription(R.id.bars, "Pages a day, last " + show.length + " days, oldest first: " + Arrays.toString(show));
    tabs(c, v, Stats.class, id, 3); v.setOnClickPendingIntent(R.id.title, go(c, "stats", PendingIntent.FLAG_IMMUTABLE)); v.setOnClickPendingIntent(R.id.open, go(c, "stats", PendingIntent.FLAG_IMMUTABLE)); return v;
  }
  static Bitmap bars(int[] m) { // coloured by the layout, so it follows light and dark
    int W = 420, H = 150, max = 1; for (int x : m) max = Math.max(max, x); Bitmap b = Bitmap.createBitmap(W, H, Bitmap.Config.ARGB_8888); Canvas g = new Canvas(b); Paint p = new Paint(Paint.ANTI_ALIAS_FLAG); float s = (float) W / m.length, gap = m.length > 10 ? 4 : 14;
    for (int i = 0; i < m.length; i++) { float h = m[i] == 0 ? 5 : Math.max(9, (H - 2f) * m[i] / max); p.setColor(Color.argb(m[i] == 0 ? 70 : i == m.length - 1 ? 255 : 165, 255, 255, 255)); g.drawRoundRect(i * s + gap / 2, H - h, (i + 1) * s - gap / 2, H, 6, 6, p); } return b;
  }
}
