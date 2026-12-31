package app.nekuno;

import android.content.*;
import android.content.pm.PackageInstaller;

/** What Android tells the app while nobody is looking at it: the phone was switched on, a newer version is in place, or it is time to check the line. */
public class Wake extends BroadcastReceiver {
    static final String TICK = "app.nekuno.TICK", FRESH = "app.nekuno.FRESH";
    @Override public void onReceive(Context c, Intent i) {
        String a = String.valueOf(i.getAction()); if (a.equals(TICK)) { Ear.check(c); return; }
        if (a.equals(FRESH)) { int s = i.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE); if (s == PackageInstaller.STATUS_PENDING_USER_ACTION) { Intent x = i.getParcelableExtra(Intent.EXTRA_INTENT); if (x != null) try { c.startActivity(x.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); Fresh.say("ask", 0); } catch (RuntimeException e) { Fresh.say("fail", 1); } } else if (s == PackageInstaller.STATUS_FAILURE_ABORTED) Fresh.no(s); else if (s != PackageInstaller.STATUS_SUCCESS) Fresh.say("fail", s); return; }
        if (!a.equals(Intent.ACTION_BOOT_COMPLETED) && !a.equals(Intent.ACTION_MY_PACKAGE_REPLACED)) return; Ear.plan(c);
        SharedPreferences s = c.getSharedPreferences("nekuno", 0); if (a.equals(Intent.ACTION_MY_PACKAGE_REPLACED) && s.contains("fresh")) { s.edit().remove("fresh").apply(); String v = ""; try { v = c.getPackageManager().getPackageInfo(c.getPackageName(), 0).versionName; } catch (android.content.pm.PackageManager.NameNotFoundException ignored) { } MailJob.post(c, Say.t(c, "Nek.uno # is here").replace("#", v), Say.t(c, "Tap to go on where you were.")); }
    }
}
