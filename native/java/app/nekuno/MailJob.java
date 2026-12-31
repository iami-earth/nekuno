package app.nekuno;

import android.app.*;
import android.app.job.*;
import android.content.*;
import android.os.*;
import java.io.IOException;
import java.util.*;
import org.json.*;

/** Every quarter of an hour or so, asks two notice boards whether something new is waiting. Runs only if the owner switched it on. While a line is open (Ear), it only makes sure that it still is. */
public class MailJob extends JobService {
    private static final int ID = 4277; private static final long EVERY = 15 * 60000L; private volatile Thread work;
    static void plan(Context c, boolean on) {
        JobScheduler s = (JobScheduler) c.getSystemService(JOB_SCHEDULER_SERVICE); if (s == null) return; if (!on) { s.cancel(ID); return; } JobInfo was = s.getPendingJob(ID); if (was != null && was.getIntervalMillis() == EVERY) return;
        s.schedule(new JobInfo.Builder(ID, new ComponentName(c, MailJob.class)).setPeriodic(EVERY).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPersisted(true).build());
    }
    @Override public boolean onStartJob(JobParameters p) { work = new Thread(() -> { try { check(); } catch (JSONException | RuntimeException ignored) { } jobFinished(p, false); }); work.start(); return true; }
    @Override public boolean onStopJob(JobParameters p) { Thread t = work; if (t != null) t.interrupt(); return false; }

    private void check() throws JSONException {
        JSONObject w = Ear.watch(this); if (!w.optBoolean("on")) return; if (w.optBoolean("ear")) { Ear.check(this); if (!Ear.where.isEmpty()) return; } JSONArray r = w.optJSONArray("relays"), t = w.optJSONArray("tags"); if (r == null || t == null) return; List<String> tags = new ArrayList<>(); for (int i = 0; i < t.length(); i++) tags.add(t.getString(i));
        Set<String> found = new LinkedHashSet<>(); int good = 0; for (int i = 0; i < r.length() && good < 2 && !Thread.currentThread().isInterrupted(); i++) try { Set<String> x = Peek.look(r.getString(i), tags, w.optLong("since"), 15000); good++; found.addAll(x); } catch (IOException | RuntimeException ignored) { }
        found(this, found);
    }
    static volatile long said = -9999;
    /** Rings once for every letter, whichever board it was seen on first. While the page itself is awake, the page says it: it can read who wrote. */
    static synchronized void found(Context c, Set<String> ids) {
        SharedPreferences s = c.getSharedPreferences("nekuno", 0); List<String> k = new ArrayList<>(Arrays.asList(s.getString("rung", "").split(" "))); int n = 0; for (String i : ids) if (!k.contains(i)) { k.add(i); n++; } if (n == 0) return; s.edit().putString("rung", String.join(" ", k.subList(Math.max(0, k.size() - 300), k.size()))).remove("known").apply();
        if (MainActivity.awake && MainActivity.front) return; String t = Say.t(c, "Something is waiting for you"), d = n == 1 ? Say.t(c, "One sealed letter. Open Nek.uno to read it.") : Say.t(c, "# sealed letters. Open Nek.uno to read them.").replace("#", String.valueOf(n)); if (!MainActivity.awake) { post(c, t, d); return; }
        long at = SystemClock.elapsedRealtime(); new Handler(Looper.getMainLooper()).postDelayed(() -> { if (said < at - 4000 && !MainActivity.front) post(c, t, d); }, 6000); // just left, or already asleep: the page gets a moment to say it better
    }
    static void post(Context c, String title, String text) {
        try { NotificationManager m = (NotificationManager) c.getSystemService(NOTIFICATION_SERVICE); if (m == null) return; m.createNotificationChannel(new NotificationChannel("letters", Say.t(c, "Letters"), NotificationManager.IMPORTANCE_DEFAULT)); PendingIntent open = PendingIntent.getActivity(c, 0, new Intent(c, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE); m.notify(1, new Notification.Builder(c, "letters").setSmallIcon(R.drawable.ic_stat).setColor(0xFFFFB52E).setContentTitle(title).setContentText(text).setContentIntent(open).setAutoCancel(true).build()); } catch (RuntimeException ignored) { }
    }
}
