package app.nekuno;

import android.app.*;
import android.app.job.*;
import android.content.*;
import android.os.Build;
import java.io.IOException;
import java.util.*;
import org.json.*;

/** Every half hour or so, asks two notice boards whether something new is waiting. Runs only if the owner switched it on. */
public class MailJob extends JobService {
    private static final int ID = 4277; private volatile Thread work;
    static void plan(Context c, boolean on) {
        JobScheduler s = (JobScheduler) c.getSystemService(JOB_SCHEDULER_SERVICE); if (s == null) return; if (!on) { s.cancel(ID); return; } if (s.getPendingJob(ID) != null) return;
        s.schedule(new JobInfo.Builder(ID, new ComponentName(c, MailJob.class)).setPeriodic(30 * 60000L).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPersisted(true).build());
    }
    @Override public boolean onStartJob(JobParameters p) { work = new Thread(() -> { try { check(); } catch (JSONException | RuntimeException ignored) { } jobFinished(p, false); }); work.start(); return true; }
    @Override public boolean onStopJob(JobParameters p) { Thread t = work; if (t != null) t.interrupt(); return false; }

    private void check() throws JSONException {
        SharedPreferences s = getSharedPreferences("nekuno", 0); JSONObject w = new JSONObject(s.getString("watch", "{}")); if (!w.optBoolean("on")) return; JSONArray r = w.optJSONArray("relays"), t = w.optJSONArray("tags"); if (r == null || t == null) return; List<String> tags = new ArrayList<>(); for (int i = 0; i < t.length(); i++) tags.add(t.getString(i));
        Set<String> known = new LinkedHashSet<>(s.getStringSet("known", new HashSet<>())), found = new LinkedHashSet<>(); int good = 0, most = 0; for (int i = 0; i < r.length() && good < 2 && !Thread.currentThread().isInterrupted(); i++) try { Set<String> x = Peek.look(r.getString(i), tags, w.optLong("since"), 15000); good++; x.removeAll(known); most = Math.max(most, x.size()); found.addAll(x); } catch (IOException | RuntimeException ignored) { }
        if (found.isEmpty()) return; known.addAll(found); List<String> k = new ArrayList<>(known); s.edit().putStringSet("known", new HashSet<>(k.subList(Math.max(0, k.size() - 300), k.size()))).apply(); post(this, Say.t(this, "Something is waiting for you"), most == 1 ? Say.t(this, "One sealed letter. Open Nek.uno to read it.") : Say.t(this, "# sealed letters. Open Nek.uno to read them.").replace("#", String.valueOf(most)));
    }
    static void post(Context c, String title, String text) {
        try { NotificationManager m = (NotificationManager) c.getSystemService(NOTIFICATION_SERVICE); if (m == null) return; m.createNotificationChannel(new NotificationChannel("letters", Say.t(c, "Letters"), NotificationManager.IMPORTANCE_DEFAULT)); PendingIntent open = PendingIntent.getActivity(c, 0, new Intent(c, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE); m.notify(1, new Notification.Builder(c, "letters").setSmallIcon(R.drawable.ic_stat).setColor(0xFFFFB52E).setContentTitle(title).setContentText(text).setContentIntent(open).setAutoCancel(true).build()); } catch (RuntimeException ignored) { }
    }
}
