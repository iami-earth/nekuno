package app.nekuno;

import android.app.PendingIntent;
import android.content.Intent;
import android.content.pm.*;
import android.os.Build;
import java.io.*;
import java.net.*;
import java.security.MessageDigest;
import java.util.*;

/** Fetches a newer copy of this app and hands it to Android's own installer. It has to be exactly the file the makers signed for, and Android itself refuses anything that is not from the same maker. */
final class Fresh {
    private static final List<String> FROM = Arrays.asList("nek.uno", "github.com"); private static volatile MainActivity page; private static volatile boolean busy, could; private static volatile byte[] held; private static volatile String heldAs;
    static void say(String what, int n) { MainActivity a = page; if (!what.equals("load")) busy = false; if (a != null) a.js("window.__fresh&&window.__fresh('" + what + "'," + n + ")"); }
    static boolean may(MainActivity a) { return Build.VERSION.SDK_INT < 26 || a.getPackageManager().canRequestPackageInstalls(); }
    /** Some phones drop the update on the way back from the page where the person has just allowed it. Then it goes on from here, with the same file. */
    static void no(int n) { MainActivity a = page; byte[] b = held; if (a == null || b == null || could || !may(a)) { held = null; say("no", n); return; } new Thread(() -> { try { install(a, b, heldAs); } catch (IOException | RuntimeException e) { say("fail", 2); } }).start(); }
    static long code(MainActivity a) { try { PackageInfo p = a.getPackageManager().getPackageInfo(a.getPackageName(), 0); return Build.VERSION.SDK_INT >= 28 ? p.getLongVersionCode() : p.versionCode; } catch (PackageManager.NameNotFoundException e) { return 0; } }
    static void get(MainActivity a, String[] urls, String sha, String version) {
        page = a; if (busy) return; busy = true; new Thread(() -> { byte[] b = null; for (String u : urls) { b = fetch(u, sha); if (b != null) break; } if (b == null) { say("fail", 0); return; } try { install(a, b, version); } catch (IOException | RuntimeException e) { say("fail", 2); } }).start();
    }
    private static byte[] fetch(String u, String sha) {
        HttpURLConnection c = null; try { URL at = new URL(u); if (!"https".equals(at.getProtocol()) || !FROM.contains(at.getHost())) return null; c = (HttpURLConnection) at.openConnection(); c.setConnectTimeout(12000); c.setReadTimeout(25000); if (c.getResponseCode() != 200) return null; int all = c.getContentLength(), last = -1; ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] x = new byte[32768]; int n;
            try (InputStream i = c.getInputStream()) { while ((n = i.read(x)) > 0) { o.write(x, 0, n); if (o.size() > 60 << 20) return null; int p = all > 0 ? (int) (100L * o.size() / all) : 0; if (p != last) say("load", last = p); } } byte[] b = o.toByteArray(); StringBuilder h = new StringBuilder(); for (byte d : MessageDigest.getInstance("SHA-256").digest(b)) h.append(String.format("%02x", d)); return h.toString().equals(sha) ? b : null;
        } catch (IOException | java.security.GeneralSecurityException | RuntimeException e) { return null; } finally { if (c != null) c.disconnect(); }
    }
    private static void install(MainActivity a, byte[] b, String version) throws IOException {
        File f = new File(a.getCacheDir(), "fresh.apk"); try (FileOutputStream o = new FileOutputStream(f)) { o.write(b); } PackageInfo p = a.getPackageManager().getPackageArchiveInfo(f.getPath(), 0); boolean good = p != null && a.getPackageName().equals(p.packageName) && p.versionCode > code(a); f.delete(); if (!good) { say("fail", 3); return; }
        PackageInstaller i = a.getPackageManager().getPackageInstaller(); PackageInstaller.SessionParams s = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL); s.setAppPackageName(a.getPackageName()); s.setSize(b.length); s.setInstallReason(PackageManager.INSTALL_REASON_USER); if (Build.VERSION.SDK_INT >= 31) s.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
        held = b; heldAs = version; could = may(a); int id = i.createSession(s); a.getSharedPreferences("nekuno", 0).edit().putString("fresh", version).commit(); try (PackageInstaller.Session x = i.openSession(id)) { try (OutputStream o = x.openWrite("nekuno", 0, b.length)) { o.write(b); x.fsync(o); } x.commit(PendingIntent.getBroadcast(a, id, new Intent(a, Wake.class).setAction(Wake.FRESH), PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0)).getIntentSender()); }
    }
}
