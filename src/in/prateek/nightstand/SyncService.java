package in.prateek.nightstand;

import android.app.*;
import android.content.*;
import android.content.pm.ServiceInfo;
import android.net.*;
import android.os.*;
import android.util.Log;
import java.io.*;

/** Optional foreground service that keeps the process alive and nudges the WebView to check Drive every 5 minutes (and when the network returns). No wake locks are held between syncs. */
public class SyncService extends Service {
  static final String PREFS = "sync_prefs", KEY_ON = "bg_sync", CH_ID = "sync";
  static final String ACTION_STOP = "in.prateek.nightstand.STOP_SYNC", ACTION_KICK = "in.prateek.nightstand.KICK_SYNC";
  static final int NOTIF_ID = 101;
  static final long INTERVAL_MS = 5 * 60 * 1000L; // 5 minutes

  static volatile boolean running;
  static volatile int ticks, delivered, hiddenDelivered;
  static volatile long lastTickAt, lastDeliveredAt;

  final Handler main = new Handler(Looper.getMainLooper());
  ConnectivityManager.NetworkCallback netCb;
  long startedAt;
  boolean wasOffline;

  final Runnable periodic = new Runnable() {
    @Override public void run() {
      if (!running) return;
      tick("timer");
      main.postDelayed(this, INTERVAL_MS);
    }
  };

  static SharedPreferences prefs(Context c) { return c.getSharedPreferences(PREFS, MODE_PRIVATE); }
  static boolean isEnabled(Context c) { return prefs(c).getBoolean(KEY_ON, false); }
  static void setEnabled(Context c, boolean on) { prefs(c).edit().putBoolean(KEY_ON, on).apply(); }

  static boolean startIfAllowed(Context c) {
    try {
      Intent i = new Intent(c, SyncService.class);
      if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i);
      else c.startService(i);
      return true;
    } catch (RuntimeException e) {
      Log.w("NightstandSync", "could not start foreground service: " + e.getClass().getSimpleName());
      return false;
    }
  }

  static void stop(Context c) {
    setEnabled(c, false);
    c.stopService(new Intent(c, SyncService.class));
  }

  @Override public void onCreate() {
    super.onCreate();
    startedAt = SystemClock.elapsedRealtime();
    self = this; createChannel(); front(); // at once: Android stops an app whose service is slow to show itself
    wasOffline = !isOnline();
    try {
      ConnectivityManager cm = (ConnectivityManager) getSystemService(CONNECTIVITY_SERVICE);
      if (cm != null) {
        netCb = new ConnectivityManager.NetworkCallback() {
          @Override public void onAvailable(Network n) {
            boolean back = wasOffline; wasOffline = false;
            if (back || SystemClock.elapsedRealtime() - startedAt > 5000L) main.post(() -> tick("network"));
          }
          @Override public void onLost(Network n) { wasOffline = !isOnline(); }
        };
        cm.registerDefaultNetworkCallback(netCb);
      }
    } catch (RuntimeException e) { netCb = null; }
  }

  @Override public int onStartCommand(Intent intent, int flags, int startId) {
    String act = intent == null ? null : intent.getAction();
    if (ACTION_STOP.equals(act)) {
      setEnabled(this, false);
      running = false;
      stopForeground(STOP_FOREGROUND_REMOVE);
      stopSelf();
      MainActivity.notifyBgState();
      return START_NOT_STICKY;
    }
    if (!isEnabled(this)) {
      running = false;
      stopSelf();
      return START_NOT_STICKY;
    }
    if (!front()) { running = false; stopSelf(); return START_NOT_STICKY; }
    boolean fresh = !running;
    running = true;
    if (fresh) {
      main.removeCallbacks(periodic);
      main.postDelayed(periodic, INTERVAL_MS);
      MainActivity.notifyBgState();
    } else if (ACTION_KICK.equals(act)) {
      main.post(() -> tick("kick"));
    }
    return START_STICKY;
  }

  static volatile SyncService self;
  /** Shows the notification. False if Android does not allow it now: then the service ends quietly and starts again with the app. */
  boolean front() {
    try {
      Notification n = buildNotification();
      if (Build.VERSION.SDK_INT >= 34) startForeground(NOTIF_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE); else startForeground(NOTIF_ID, n);
      return true;
    } catch (RuntimeException e) { Log.w("NightstandSync", "not allowed now: " + e.getClass().getSimpleName()); return false; }
  }
  /** The page does the syncing. When it was closed (swiped away, or after a restart) the notification says so instead of claiming to sync. */
  static void pageChanged() { SyncService s = self; if (s != null && running) s.main.post(() -> { if (running) s.front(); }); }

  void tick(String why) {
    if (!running || !isOnline()) return;
    ticks++;
    lastTickAt = System.currentTimeMillis();
    Log.i("NightstandSync", "tick #" + ticks + " (" + why + ")");
    MainActivity.bgTick();
  }

  boolean isOnline() {
    try {
      ConnectivityManager cm = (ConnectivityManager) getSystemService(CONNECTIVITY_SERVICE);
      if (cm == null) return false;
      Network n = cm.getActiveNetwork();
      if (n == null) return false;
      NetworkCapabilities nc = cm.getNetworkCapabilities(n);
      return nc != null && nc.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET);
    } catch (RuntimeException e) { return false; }
  }

  void createChannel() {
    if (Build.VERSION.SDK_INT < 26) return;
    NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
    if (nm == null) return;
    NotificationChannel ch = new NotificationChannel(CH_ID, "Background sync", NotificationManager.IMPORTANCE_LOW);
    ch.setDescription("Quiet status while Nightstand keeps your books in sync");
    ch.setShowBadge(false);
    ch.enableLights(false);
    ch.enableVibration(false);
    ch.setSound(null, null);
    nm.createNotificationChannel(ch);
  }

  Notification buildNotification() {
    int imm = Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0;
    PendingIntent open = PendingIntent.getActivity(this, 1,
      new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP),
      PendingIntent.FLAG_UPDATE_CURRENT | imm);
    PendingIntent stop = PendingIntent.getService(this, 2,
      new Intent(this, SyncService.class).setAction(ACTION_STOP),
      PendingIntent.FLAG_UPDATE_CURRENT | imm);
    Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, CH_ID) : new Notification.Builder(this);
    b.setSmallIcon(R.drawable.ic_sync)
      .setContentTitle("Nightstand")
      .setContentText(MainActivity.active != null ? "Keeping your books in sync" : "Sync is paused. Tap to open Nightstand and go on.")
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setContentIntent(open)
      .addAction(new Notification.Action.Builder(null, "Stop", stop).build());
    if (Build.VERSION.SDK_INT >= 31) b.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE);
    return b.build();
  }

  @Override public void onDestroy() {
    running = false; if (self == this) self = null;
    main.removeCallbacks(periodic);
    if (netCb != null) {
      try { ((ConnectivityManager) getSystemService(CONNECTIVITY_SERVICE)).unregisterNetworkCallback(netCb); }
      catch (RuntimeException ignored) {}
      netCb = null;
    }
    MainActivity.notifyBgState();
    super.onDestroy();
  }

  @Override public IBinder onBind(Intent intent) { return null; }

  @Override protected void dump(FileDescriptor fd, PrintWriter w, String[] args) {
    w.println("SyncService running=" + running + " enabled=" + isEnabled(this)
      + " ticks=" + ticks + " delivered=" + delivered + " hiddenDelivered=" + hiddenDelivered
      + " lastTickAt=" + lastTickAt + " lastDeliveredAt=" + lastDeliveredAt);
  }
}
