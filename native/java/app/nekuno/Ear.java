package app.nekuno;

import android.app.*;
import android.content.*;
import android.net.*;
import android.os.*;
import java.io.IOException;
import java.net.Socket;
import java.util.*;
import org.json.*;

/** Keeps one line to one notice board open, so that a letter rings within seconds. Runs only if the owner chose "at once", and Android shows a quiet note while it does. */
public class Ear extends Service {
    private static final int NOTE = 2, QUIET = 10 * 60000; static volatile long heard; static volatile String where = ""; private static volatile Ear self;
    private volatile Thread work; private volatile Socket line; private volatile boolean on, kicked; private String key = ""; private PowerManager.WakeLock lock; private ConnectivityManager.NetworkCallback net; private int tries;

    static JSONObject watch(Context c) { try { return new JSONObject(c.getSharedPreferences("nekuno", 0).getString("watch", "{}")); } catch (JSONException e) { return new JSONObject(); } }
    static void plan(Context c) { JSONObject w = watch(c); Intent i = new Intent(c, Ear.class); try { if (w.optBoolean("on") && w.optBoolean("ear")) c.startForegroundService(i); else c.stopService(i); } catch (RuntimeException ignored) { } /* not allowed right now: the half-hourly look tries again */ }
    /** Called by an alarm every few minutes, which also arrives in the deepest sleep: is the line still alive? */
    static void check(Context c) { Ear e = self; if (e == null) { plan(c); return; } e.alarm(); if (System.currentTimeMillis() - heard > QUIET) e.cut(); e.kick(); }

    @Override public IBinder onBind(Intent i) { return null; }
    @Override public void onCreate() {
        super.onCreate(); self = this; PowerManager p = (PowerManager) getSystemService(POWER_SERVICE); if (p != null) { lock = p.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "nekuno:ear"); lock.setReferenceCounted(false); }
        ConnectivityManager m = (ConnectivityManager) getSystemService(CONNECTIVITY_SERVICE); if (m != null) try { m.registerDefaultNetworkCallback(net = new ConnectivityManager.NetworkCallback() { private Network was; @Override public void onAvailable(Network n) { if (was != null && !was.equals(n)) cut(); was = n; tries = 0; kick(); } @Override public void onLost(Network n) { cut(); } }); } catch (RuntimeException e) { net = null; }
    }
    @Override public int onStartCommand(Intent i, int flags, int id) {
        try { startForeground(NOTE, note()); } catch (RuntimeException e) { stopSelf(); return START_NOT_STICKY; }
        JSONObject w = watch(this); if (!w.optBoolean("on") || !w.optBoolean("ear")) { stopSelf(); return START_NOT_STICKY; }
        String k = w.optJSONArray("tags") + " " + w.optJSONArray("relays"); on = true; alarm(); if (work == null) { key = k; (work = new Thread(this::run, "ear")).start(); } else if (!k.equals(key)) { key = k; tries = 0; cut(); kick(); } return START_STICKY;
    }
    /** Swiped away: the page is gone, the line stays. */
    @Override public void onTaskRemoved(Intent i) { MainActivity.awake = false; super.onTaskRemoved(i); }
    @Override public void onDestroy() { on = false; self = null; where = ""; cut(); kick(); ConnectivityManager m = (ConnectivityManager) getSystemService(CONNECTIVITY_SERVICE); if (m != null && net != null) try { m.unregisterNetworkCallback(net); } catch (RuntimeException ignored) { } AlarmManager a = (AlarmManager) getSystemService(ALARM_SERVICE); if (a != null) a.cancel(tick()); if (lock != null && lock.isHeld()) lock.release(); super.onDestroy(); }

    private Notification note() {
        NotificationManager m = (NotificationManager) getSystemService(NOTIFICATION_SERVICE); NotificationChannel c = new NotificationChannel("line", Say.t(this, "Listening"), NotificationManager.IMPORTANCE_LOW); c.setShowBadge(false); if (m != null) m.createNotificationChannel(c);
        PendingIntent open = PendingIntent.getActivity(this, 0, new Intent(this, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        return new Notification.Builder(this, "line").setSmallIcon(R.drawable.ic_stat).setColor(0xFFFFB52E).setContentTitle(Say.t(this, "Listening for letters")).setContentText(Say.t(this, "They ring as soon as they are there.")).setContentIntent(open).setOngoing(true).setShowWhen(false).build();
    }
    private PendingIntent tick() { return PendingIntent.getBroadcast(this, 3, new Intent(this, Wake.class).setAction(Wake.TICK), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE); }
    private void alarm() { AlarmManager a = (AlarmManager) getSystemService(ALARM_SERVICE); if (a != null) try { a.setAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, SystemClock.elapsedRealtime() + 9 * 60000, tick()); } catch (RuntimeException ignored) { } }
    private void hold(long ms) { if (lock != null) try { lock.acquire(ms); } catch (RuntimeException ignored) { } }
    private void cut() { Socket s = line; line = null; if (s != null) new Thread(() -> { try { s.close(); } catch (IOException ignored) { } }).start(); }
    private synchronized void kick() { kicked = true; notifyAll(); }
    private synchronized void pause(long ms) { if (!kicked && on) try { wait(ms); } catch (InterruptedException ignored) { } kicked = false; }

    private void run() {
        while (on) {
            JSONObject w = watch(this); JSONArray r = w.optJSONArray("relays"), t = w.optJSONArray("tags"); List<String> tags = new ArrayList<>(); for (int i = 0; t != null && i < t.length(); i++) tags.add(t.optString(i)); boolean[] got = {false}; long t0 = System.currentTimeMillis();
            for (int i = 0; r != null && i < r.length() && on && !got[0]; i++) { String u = r.optString(i); if (!u.startsWith("ws")) continue; hold(30000);
                try { Peek.listen(u, tags, w.optLong("since"), QUIET, new Peek.Heard() { public void line(Socket s) { line = s; } public void alive() { heard = System.currentTimeMillis(); } public void ids(Set<String> ids) { got[0] = true; tries = 0; alive(); where = u; hold(10000); MailJob.found(Ear.this, ids); } }); } catch (IOException | RuntimeException ignored) { } where = ""; }
            if (!on) return; if (System.currentTimeMillis() - t0 > 60000) tries = 0; pause(Math.min(300000, 2000L << Math.min(8, tries++)));
        }
    }
}
