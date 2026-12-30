package in.prateek.nightstand;

import android.content.*;

/** Restarts background sync after a reboot or app update, only if the owner turned it on and Android allows it. */
public class BootReceiver extends BroadcastReceiver {
  @Override public void onReceive(Context c, Intent i) {
    if (i == null) return;
    String a = i.getAction();
    if (!Intent.ACTION_BOOT_COMPLETED.equals(a) && !Intent.ACTION_MY_PACKAGE_REPLACED.equals(a)) return;
    Worker.plan(c);
    if (SyncService.isEnabled(c)) SyncService.startIfAllowed(c);
  }
}
