package app.nekuno;

import android.Manifest;
import android.app.*;
import android.app.job.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.hardware.camera2.*;
import android.net.Uri;
import android.net.wifi.WifiManager;
import android.os.*;
import android.util.Base64;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import org.json.*;

/** The few things a web page cannot do by itself. Called from the page on a background thread. */
final class Bridge implements LanMesh.Listener {
    private final MainActivity a; private LanMesh lan; private WifiManager.MulticastLock lock; private ApkServer server; private boolean wantLan; private String served;
    Bridge(MainActivity a) { this.a = a; }

    @JavascriptInterface public String version() { return "7.0"; }
    /** A number that stays the same on this phone, also after the app was removed and installed again. Never leaves the phone as it is. */
    @JavascriptInterface @SuppressWarnings("HardwareIds") public String device() { String s = android.provider.Settings.Secure.getString(a.getContentResolver(), android.provider.Settings.Secure.ANDROID_ID); return s == null ? "" : s; }
    @JavascriptInterface public void lang(String l) { a.getSharedPreferences("nekuno", 0).edit().putString("lang", Say.known(l)).apply(); }
    @JavascriptInterface public void ready() { a.pageReady(); }
    @JavascriptInterface public void keepOn(boolean on) { a.ui.post(() -> { if (on) a.getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else a.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); }); }
    @JavascriptInterface public void vibrate(String pattern) {
        try { JSONArray p = new JSONArray(pattern); Vibrator v = (Vibrator) a.getSystemService(Context.VIBRATOR_SERVICE); if (v == null || !v.hasVibrator() || p.length() == 0) return; if (p.length() == 1) { if (p.getLong(0) > 0) v.vibrate(VibrationEffect.createOneShot(Math.min(400, p.getLong(0)), VibrationEffect.DEFAULT_AMPLITUDE)); return; } long[] t = new long[Math.min(p.length(), 12) + 1]; for (int i = 1; i < t.length; i++) t[i] = Math.min(400, p.getLong(i - 1)); v.vibrate(VibrationEffect.createWaveform(t, -1)); } catch (JSONException | RuntimeException ignored) { }
    }
    @JavascriptInterface public void torch(boolean on) { try { CameraManager m = (CameraManager) a.getSystemService(Context.CAMERA_SERVICE); for (String id : m.getCameraIdList()) if (Boolean.TRUE.equals(m.getCameraCharacteristics(id).get(CameraCharacteristics.FLASH_INFO_AVAILABLE))) { m.setTorchMode(id, on); return; } } catch (CameraAccessException | RuntimeException ignored) { } }

    /* ---------- phones on the same Wi-Fi ---------- */
    @JavascriptInterface public synchronized void lanStart() {
        wantLan = true; if (served != null && server == null) serveApk(served); if (lan != null) return; try { WifiManager w = (WifiManager) a.getApplicationContext().getSystemService(Context.WIFI_SERVICE); if (w != null) { lock = w.createMulticastLock("nekuno"); lock.setReferenceCounted(false); lock.acquire(); } LanMesh m = new LanMesh(this); m.start(); lan = m; } catch (IOException | RuntimeException e) { release(); }
    }
    @JavascriptInterface public synchronized void lanStop() { wantLan = false; if (lan != null) lan.stop(); lan = null; release(); }
    @JavascriptInterface public void lanSend(String link, String data) { if (link.startsWith("w")) { ApkServer s = server; if (s != null) s.send(link, Base64.decode(data, Base64.NO_WRAP)); return; } LanMesh m = lan; if (m != null) m.send(link, Base64.decode(data, Base64.NO_WRAP)); }
    @JavascriptInterface public void lanClose(String link) { if (link.startsWith("w")) { ApkServer s = server; if (s != null) s.close(link); return; } LanMesh m = lan; if (m != null) m.close(link); }
    private void release() { try { if (lock != null && lock.isHeld()) lock.release(); } catch (RuntimeException ignored) { } lock = null; }
    synchronized void lanPause() { boolean w = wantLan; lanStop(); wantLan = w; String s = served; stopServe(); served = s; }
    void lanResume() { if (wantLan || served != null) new Thread(this::lanStart).start(); }
    @Override public void up(String l) { a.js("window.__native&&window.__native('lan-up','" + l + "')"); }
    @Override public void down(String l) { a.js("window.__native&&window.__native('lan-down','" + l + "')"); }
    @Override public void message(String l, byte[] d) { a.js("window.__native&&window.__native('lan-msg','" + l + "','" + Base64.encodeToString(d, Base64.NO_WRAP) + "')"); }

    /* ---------- the app hands itself over ---------- */
    private byte[] self() throws IOException { return GiftApk.load(new File(a.getApplicationInfo().sourceDir)); }
    private byte[] copy(String gift) throws IOException { byte[] me = self(); return gift == null || gift.isEmpty() ? me : GiftApk.write(me, Base64.decode(gift, Base64.NO_WRAP)); }
    @JavascriptInterface public String getGift() { try { byte[] g = GiftApk.read(self()); return g == null ? "" : Base64.encodeToString(g, Base64.NO_WRAP); } catch (IOException | RuntimeException e) { return ""; } }
    @JavascriptInterface public void shareApk(String gift, String text) { new Thread(() -> { try { share(put("nekuno.apk", copy(gift)), "application/vnd.android.package-archive", text); } catch (IOException | RuntimeException e) { say("The copy could not be made."); } }).start(); }
    @JavascriptInterface public synchronized String serveApk(String gift) {
        try { List<String> at = ApkServer.addresses(); if (at.isEmpty()) return "null"; String code = gift == null ? "" : gift.replace('+', '-').replace('/', '_'); if (server != null) server.offer(copy(gift), nameIn(gift), code); else server = new ApkServer(copy(gift), nameIn(gift), code, 8787, p -> a.getAssets().open(p), this); served = gift == null ? "" : gift; JSONObject o = new JSONObject(); o.put("url", "http://" + at.get(0) + ":" + server.port()); o.put("all", new JSONArray(at)); return o.toString(); } catch (IOException | JSONException | RuntimeException e) { return "null"; }
    }
    @JavascriptInterface public synchronized void stopServe() { if (server != null) server.stop(); server = null; served = null; }
    @JavascriptInterface public synchronized boolean serving() { return server != null; }
    @JavascriptInterface public void setName(String n) { a.getSharedPreferences("nekuno", 0).edit().putString("name", n).apply(); }
    private String nameIn(String gift) { return a.getSharedPreferences("nekuno", 0).getString("name", ""); }

    /* ---------- sharing and files ---------- */
    private File put(String name, byte[] b) throws IOException { File d = new File(a.getCacheDir(), "share"); if (!d.isDirectory() && !d.mkdirs()) throw new IOException("no room"); File f = new File(d, name); try (FileOutputStream o = new FileOutputStream(f)) { o.write(b); } return f; }
    private void share(File f, String type, String text) { Uri u = Uri.parse("content://app.nekuno.share/" + f.getName()); Intent i = new Intent(Intent.ACTION_SEND).setType(type).putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION); i.setClipData(ClipData.newRawUri("", u)); if (text != null && !text.isEmpty()) i.putExtra(Intent.EXTRA_TEXT, text); start(i); }
    private void start(Intent i) { a.ui.post(() -> { try { a.startActivity(Intent.createChooser(i, null)); } catch (RuntimeException e) { say("No app can take that."); } }); }
    private void say(String s) { a.ui.post(() -> android.widget.Toast.makeText(a, Say.t(a, s), android.widget.Toast.LENGTH_LONG).show()); }
    @JavascriptInterface public void shareText(String t) { start(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, t)); }
    @JavascriptInterface public void shareImage(String jpg, String text) { new Thread(() -> { try { share(put("nekuno-" + System.currentTimeMillis() % 100000 + ".jpg", Base64.decode(jpg, Base64.NO_WRAP)), "image/jpeg", text); } catch (IOException | RuntimeException e) { say("The picture could not be made."); } }).start(); }
    /** A film, or anything else that was made on this phone. Older ones are cleared away first. */
    @JavascriptInterface public String shareFile(String data, String name, String type, String text) { String n = String.valueOf(name).replaceAll("[^A-Za-z0-9._-]", ""), end = n.contains(".") ? n.substring(n.lastIndexOf('.')) : ".bin"; if (!String.valueOf(type).matches("(video|image|audio)/[a-z0-9.+-]+")) return ""; new Thread(() -> { try { File[] old = new File(a.getCacheDir(), "share").listFiles((d, f) -> f.startsWith("film-")); if (old != null) for (File f : old) if (f.lastModified() < System.currentTimeMillis() - 600000) f.delete(); share(put("film-" + System.currentTimeMillis() % 100000 + end, Base64.decode(data, Base64.NO_WRAP)), type, text); } catch (IOException | RuntimeException e) { say("The film could not be sent."); } }).start(); return "ok"; }
    @JavascriptInterface public void saveFile(String name, String data, String type) { byte[] b = Base64.decode(data, Base64.NO_WRAP); a.ui.post(() -> a.save(name, b, type)); }

    /* ---------- never losing a light ---------- */
    // Two places outlive the app: Android's own backup (and "keep app data" when uninstalling), and a picture in the gallery.
    private File lightFile() { return new File(new File(a.getFilesDir(), "keep"), "light"); }
    @JavascriptInterface public synchronized void keep(String data) { File f = lightFile(); if (data == null || data.isEmpty()) { f.delete(); return; } File d = f.getParentFile(), t = new File(d, "light.new"); if (d == null || !(d.isDirectory() || d.mkdirs())) return; try (FileOutputStream o = new FileOutputStream(t)) { o.write(Base64.decode(data, Base64.NO_WRAP)); o.getFD().sync(); } catch (IOException | RuntimeException e) { t.delete(); return; } if (t.renameTo(f)) new android.app.backup.BackupManager(a).dataChanged(); }
    @JavascriptInterface public synchronized String kept() { File f = lightFile(); if (!f.isFile()) return ""; try { return Base64.encodeToString(GiftApk.load(f), Base64.NO_WRAP); } catch (IOException | RuntimeException e) { return ""; } }
    /** Puts the picture into the gallery and returns its address there, or nothing if this Android wants the person to choose a place. */
    @JavascriptInterface public String savePicture(String name, String data) {
        if (Build.VERSION.SDK_INT < 29) return ""; ContentResolver r = a.getContentResolver(); Uri u = null; try { ContentValues v = new ContentValues(); v.put("_display_name", name); v.put("mime_type", "image/jpeg"); v.put("relative_path", "Pictures/Nekuno"); v.put("is_pending", 1); u = r.insert(android.provider.MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v); if (u == null || !write(u, "w", data)) throw new IOException("no room"); v.clear(); v.put("is_pending", 0); r.update(u, v, null, null); return u.toString(); } catch (IOException | RuntimeException e) { if (u != null) try { r.delete(u, null, null); } catch (RuntimeException ignored) { } return ""; }
    }
    @JavascriptInterface public boolean updatePicture(String uri, String data) { try { return write(Uri.parse(uri), "rwt", data); } catch (IOException | RuntimeException e) { return false; } }
    @JavascriptInterface public void dropPicture(String uri) { try { a.getContentResolver().delete(Uri.parse(uri), null, null); } catch (RuntimeException ignored) { } }
    private boolean write(Uri u, String mode, String data) throws IOException { try (OutputStream o = a.getContentResolver().openOutputStream(u, mode)) { if (o == null) return false; o.write(Base64.decode(data, Base64.NO_WRAP)); return true; } }

    /* ---------- for the check-up ---------- */
    @JavascriptInterface public synchronized String lanInfo() { try { List<String> at = ApkServer.addresses(); JSONObject o = new JSONObject(); o.put("on", lan != null); o.put("ip", at.isEmpty() ? "" : at.get(0)); o.put("serving", server != null); return o.toString(); } catch (JSONException | RuntimeException e) { return "null"; } }
    @JavascriptInterface public String noteState() { NotificationManager m = (NotificationManager) a.getSystemService(Context.NOTIFICATION_SERVICE); return m != null && m.areNotificationsEnabled() ? "granted" : "default"; }
    @JavascriptInterface public String pickPhoto() { a.ui.post(a::pickPhoto); return "ok"; }
    @JavascriptInterface public String openFile() { a.ui.post(a::pick); return "ok"; }

    /* ---------- "a letter arrived", without anyone's push service ---------- */
    @JavascriptInterface public void askNotify() { if (Build.VERSION.SDK_INT >= 33 && a.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) a.ui.post(() -> a.requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, MainActivity.ASK_NOTIFY)); else a.js("window.__noted&&window.__noted()"); }
    @JavascriptInterface public void notify(String title, String text) { MailJob.said = android.os.SystemClock.elapsedRealtime(); MailJob.post(a, title, text); }
    @JavascriptInterface public void watch(String json) { a.getSharedPreferences("nekuno", 0).edit().putString("watch", json).apply(); try { MailJob.plan(a, new JSONObject(json).optBoolean("on")); Ear.plan(a); } catch (JSONException | RuntimeException ignored) { } }
    /** Whether Android lets the line stay open in its deepest sleep, and the system's own question about it. */
    @JavascriptInterface public boolean mayStayUp() { PowerManager p = (PowerManager) a.getSystemService(Context.POWER_SERVICE); return p != null && p.isIgnoringBatteryOptimizations(a.getPackageName()); }
    @JavascriptInterface @SuppressWarnings("BatteryLife") public void askStayUp() { a.ui.post(() -> { try { a.startActivity(new Intent(android.provider.Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + a.getPackageName()))); } catch (RuntimeException e) { try { a.startActivity(new Intent(android.provider.Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)); } catch (RuntimeException ignored) { } } }); }
    /** Which board the open line goes to, or nothing. */
    @JavascriptInterface public String ear() { return Ear.where; }

    /* ---------- a newer version ---------- */
    @JavascriptInterface public String build() { return String.valueOf(Fresh.code(a)); }
    /** Who installed this app: a store that brings updates by itself is left to do so. */
    @JavascriptInterface public String from() { try { String s = Build.VERSION.SDK_INT >= 30 ? a.getPackageManager().getInstallSourceInfo(a.getPackageName()).getInstallingPackageName() : a.getPackageManager().getInstallerPackageName(a.getPackageName()); return s == null ? "" : s; } catch (PackageManager.NameNotFoundException | RuntimeException e) { return ""; } }
    @JavascriptInterface public void fresh(String urls, String sha, String version) { Fresh.get(a, String.valueOf(urls).split(" "), String.valueOf(sha), String.valueOf(version)); }
    void close() { lanStop(); stopServe(); }
}
