package in.prateek.nightstand;

import android.app.Activity;
import android.app.PendingIntent;
import android.content.*;
import com.google.android.gms.auth.api.identity.*;
import com.google.android.gms.common.ConnectionResult;
import com.google.android.gms.common.GoogleApiAvailability;
import com.google.android.gms.common.api.*;
import java.util.*;

/** Google Drive permission through Google Play services: Google knows the app by its name and signing key, so there is no password or key inside it. */
final class Drive {
  static final int ASK = 3;
  static final List<Scope> WANT = Arrays.asList(new Scope("https://www.googleapis.com/auth/drive"), new Scope("https://www.googleapis.com/auth/drive.appdata"));
  interface Done { void on(String token, String err); }
  final Activity a; final SharedPreferences p; private String last;
  Drive(Activity a) { this.a = a; p = a.getSharedPreferences("drive", Context.MODE_PRIVATE); }

  boolean linked() { return p.getBoolean("linked", false); }
  void forget() { last = null; p.edit().clear().apply(); }
  private AuthorizationRequest ask() { return AuthorizationRequest.builder().setRequestedScopes(WANT).build(); }
  private boolean playOk() {
    try { return GoogleApiAvailability.getInstance().isGooglePlayServicesAvailable(a) == ConnectionResult.SUCCESS; }
    catch (Throwable e) { return false; }
  }

  /** The owner pressed Connect: shows Google's screens when they are needed. */
  void connect(Done d) {
    if (!playOk()) { d.on(null, "play"); return; }
    try {
      Identity.getAuthorizationClient(a).authorize(ask()).addOnSuccessListener(r -> {
        if (!r.hasResolution()) { take(r, d); return; }
        PendingIntent i = r.getPendingIntent();
        try { a.startIntentSenderForResult(i.getIntentSender(), ASK, null, 0, 0, 0); } catch (IntentSender.SendIntentException e) { d.on(null, "Google's sign-in screen could not open."); }
      }).addOnFailureListener(e -> d.on(null, why(e)));
    } catch (RuntimeException e) { d.on(null, playOk() ? why(e) : "play"); }
  }
  void answered(int res, Intent data, Done d) {
    if (res != Activity.RESULT_OK && data == null) { d.on(null, "Google Drive was not connected."); return; }
    try { take(Identity.getAuthorizationClient(a).getAuthorizationResultFromIntent(data), d); } catch (ApiException e) { d.on(null, why(e)); } catch (RuntimeException e) { d.on(null, playOk() ? why(e) : "play"); }
  }
  private void take(AuthorizationResult r, Done d) {
    if (r.getAccessToken() == null || !r.getGrantedScopes().containsAll(Arrays.asList(WANT.get(0).getScopeUri(), WANT.get(1).getScopeUri()))) { d.on(null, "Tick every Google Drive box on Google's page, then try again."); return; }
    last = r.getAccessToken(); p.edit().putBoolean("linked", true).apply(); d.on(last, null);
  }
  /** A key for the next few minutes, without any screen. stale: Google refused the last one. */
  void token(boolean stale, Done d) {
    if (!linked()) { d.on(null, "auth"); return; }
    if (!playOk()) { d.on(null, "play"); return; }
    try {
      if (stale && last != null) { String old = last; last = null; Identity.getAuthorizationClient(a).clearToken(ClearTokenRequest.builder().setToken(old).build()).addOnCompleteListener(t -> token(false, d)); return; }
      Identity.getAuthorizationClient(a).authorize(ask()).addOnSuccessListener(r -> {
        if (r.hasResolution() || r.getAccessToken() == null) { p.edit().putBoolean("linked", false).apply(); d.on(null, "auth"); return; } // permission was taken back
        last = r.getAccessToken(); d.on(last, null);
      }).addOnFailureListener(e -> { String w = why(e); d.on(null, w.equals("setup") || w.equals("play") ? w : "offline"); });
    } catch (RuntimeException e) { d.on(null, playOk() ? "offline" : "play"); }
  }
  /** Silent token with only the drive.appdata scope, for the Explain server. Never touches last or the linked flag. */
  void aiToken(Done d) {
    if (!linked()) { d.on(null, "auth"); return; }
    if (!playOk()) { d.on(null, "play"); return; }
    try {
      String ap = "https://www.googleapis.com/auth/drive.appdata";
      AuthorizationRequest req = AuthorizationRequest.builder().setRequestedScopes(Collections.singletonList(new Scope(ap))).build();
      Identity.getAuthorizationClient(a).authorize(req).addOnSuccessListener(r -> {
        if (r.hasResolution() || r.getAccessToken() == null || !r.getGrantedScopes().contains(ap)) { d.on(null, "auth"); return; }
        d.on(r.getAccessToken(), null);
      }).addOnFailureListener(e -> { String w = why(e); d.on(null, w.equals("play") ? "play" : w.equals("offline") ? "offline" : "auth"); });
    } catch (RuntimeException e) { d.on(null, playOk() ? "offline" : "play"); }
  }
  static String why(Exception e) {
    int c = e instanceof ApiException ? ((ApiException) e).getStatusCode() : -1;
    if (c == ConnectionResult.SERVICE_MISSING || c == ConnectionResult.SERVICE_DISABLED || c == ConnectionResult.SERVICE_INVALID || c == ConnectionResult.SERVICE_VERSION_UPDATE_REQUIRED || c == CommonStatusCodes.API_NOT_CONNECTED) return "play";
    return c == CommonStatusCodes.DEVELOPER_ERROR ? "setup" : c == CommonStatusCodes.NETWORK_ERROR || c == CommonStatusCodes.TIMEOUT ? "offline" : c == CommonStatusCodes.CANCELED || c == CommonStatusCodes.SIGN_IN_REQUIRED ? "Google Drive was not connected." : "Google answered with an error (" + c + "). " + (e.getMessage() == null ? "" : e.getMessage());
  }
}
