package app.nekuno;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.graphics.*;
import android.media.ExifInterface;
import android.net.Uri;
import android.os.*;
import android.provider.OpenableColumns;
import android.util.Base64;
import android.view.*;
import android.webkit.*;
import android.widget.FrameLayout;
import java.io.*;
import java.util.*;

/** One full-screen web view that shows the pages packed inside the app. Nothing is loaded from the internet. */
public class MainActivity extends Activity {
    static final String HOST = "nekuno.localhost", HOME = "https://" + HOST + "/index.html";
    static final int ASK_CAMERA = 1, ASK_NOTIFY = 2, PICK = 3, SAVE = 4, PHOTO = 5, ASK_MIC = 6;
    /** The only places a tap may lead to. They open in the real browser, never in here. */
    private static final List<String> OUT = Arrays.asList("github.com", "iami.earth", "nek.uno", "zapstore.dev");
    WebView web; private FrameLayout root; private Bridge bridge; private PermissionRequest camera; private boolean ready, away; private final List<String> waiting = new ArrayList<>(); private byte[] toSave; private String insets = "";
    final Handler ui = new Handler(Looper.getMainLooper()); /** The page is running and hears its letters itself. */ static volatile boolean awake, front;
    private final Runnable rest = () -> { if (web != null) { away = true; awake = false; bridge.lanPause(); web.onPause(); web.pauseTimers(); } };

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state); Window w = getWindow(); w.setStatusBarColor(Color.TRANSPARENT); w.setNavigationBarColor(Color.TRANSPARENT);
        if (Build.VERSION.SDK_INT >= 30) w.setDecorFitsSystemWindows(false); else w.getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        if (Build.VERSION.SDK_INT >= 29) { w.setNavigationBarContrastEnforced(false); w.setStatusBarContrastEnforced(false); }
        root = new FrameLayout(this); root.setBackgroundColor(0xFF07211F); setContentView(root); root.setOnApplyWindowInsetsListener((v, in) -> { measure(in); return in.consumeSystemWindowInsets(); });
        bridge = new Bridge(this); if (build()) take(getIntent());
    }

    private boolean build() {
        try { web = new WebView(this); } catch (RuntimeException e) { new AlertDialog.Builder(this).setTitle(Say.t(this, "Nek.uno needs Android System WebView")).setMessage(Say.t(this, "Install or enable \"Android System WebView\", then open Nek.uno again.")).setPositiveButton("OK", (d, x) -> finish()).setCancelable(false).show(); return false; }
        ready = false; WebSettings s = web.getSettings(); s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setDatabaseEnabled(true); s.setMediaPlaybackRequiresUserGesture(false); s.setAllowFileAccess(false); s.setAllowContentAccess(false); s.setGeolocationEnabled(false); s.setSupportZoom(false); s.setTextZoom(Math.min(130, Math.max(90, s.getTextZoom())));
        web.setBackgroundColor(0xFF07211F); web.setOverScrollMode(View.OVER_SCROLL_NEVER); web.setHapticFeedbackEnabled(false); web.setOnLongClickListener(v -> { WebView.HitTestResult h = web.getHitTestResult(); return h == null || h.getType() != WebView.HitTestResult.EDIT_TEXT_TYPE; });
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return HOST.equals(r.getUrl().getHost()) ? asset(r.getUrl().getPath()) : null; }
            @Override public void onPageStarted(WebView v, String url, android.graphics.Bitmap icon) { ready = false; awake = false; bridge.lanPause(); }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { Uri u = r.getUrl(); if (HOST.equals(u.getHost())) return false; if (r.hasGesture() && ("bitcoin".equals(u.getScheme()) || "mailto".equals(u.getScheme()) || ("https".equals(u.getScheme()) && OUT.contains(String.valueOf(u.getHost()))))) try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (RuntimeException ignored) { } return true; }
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { root.removeView(v); v.destroy(); web = null; build(); return true; }
        });
        web.setWebChromeClient(new WebChromeClient() {
            // The camera for scanning a light, the microphone for a voice message. Nothing else, and only for our own page.
            @Override public void onPermissionRequest(PermissionRequest r) { ui.post(() -> { List<String> l = Arrays.asList(r.getResources()); boolean mic = l.contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE); String res = mic ? PermissionRequest.RESOURCE_AUDIO_CAPTURE : PermissionRequest.RESOURCE_VIDEO_CAPTURE, name = mic ? Manifest.permission.RECORD_AUDIO : Manifest.permission.CAMERA; if (!HOST.equals(r.getOrigin().getHost()) || l.size() != 1 || !l.contains(res)) { r.deny(); return; } if (checkSelfPermission(name) == PackageManager.PERMISSION_GRANTED) r.grant(new String[]{res}); else { camera = r; requestPermissions(new String[]{name}, mic ? ASK_MIC : ASK_CAMERA); } }); }
        });
        web.addJavascriptInterface(bridge, "NekunoNative"); root.addView(web, new FrameLayout.LayoutParams(-1, -1)); web.loadUrl(HOME); return true;
    }

    private WebResourceResponse asset(String path) {
        if (path == null || path.equals("/")) path = "/index.html"; String ext = path.substring(path.lastIndexOf('.') + 1), type = ext.equals("html") ? "text/html" : ext.equals("js") ? "text/javascript" : ext.equals("css") ? "text/css" : ext.equals("woff2") ? "font/woff2" : ext.equals("png") ? "image/png" : "application/octet-stream"; Map<String, String> h = new HashMap<>(); h.put("Cache-Control", "no-cache");
        try { if (path.contains("..")) throw new FileNotFoundException(); return new WebResourceResponse(type, type.startsWith("text") ? "utf-8" : null, 200, "OK", h, getAssets().open("www" + path)); } catch (IOException e) { return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", h, new ByteArrayInputStream(new byte[0])); }
    }

    private void measure(WindowInsets in) {
        int t, b, k = 0; if (Build.VERSION.SDK_INT >= 30) { android.graphics.Insets s = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout()); t = s.top; b = s.bottom; k = in.getInsets(WindowInsets.Type.ime()).bottom; } else { t = in.getSystemWindowInsetTop(); b = in.getSystemWindowInsetBottom(); if (b > 120 * getResources().getDisplayMetrics().density) { k = b; b = 0; } }
        float d = getResources().getDisplayMetrics().density; insets = "window.__insets&&window.__insets(" + Math.round(t / d) + "," + (k > 0 ? 0 : Math.round(b / d)) + "," + Math.round(k / d) + ")"; js(insets);
    }

    /** Runs a line of script in the page. Safe to call from any thread. */
    void js(String code) { ui.post(() -> { if (web != null) web.evaluateJavascript(code, null); }); }
    static String quote(String s) { return org.json.JSONObject.quote(s).replace("\u2028", "\\u2028").replace("\u2029", "\\u2029"); }
    void pageReady() { ui.post(() -> { ready = true; awake = !away; js(insets); for (String w : waiting) js(w); waiting.clear(); }); }
    private void open(String name, String data) { String c = "window.__open&&window.__open(" + quote(name) + "," + quote(data) + ")"; if (ready) js(c); else waiting.add(c); }

    private void take(Intent i) { // a code, or a backup file, handed over by another app
        if (i == null || i.getAction() == null) return; Uri u = Intent.ACTION_SEND.equals(i.getAction()) ? (Uri) i.getParcelableExtra(Intent.EXTRA_STREAM) : i.getData(); String text = i.getStringExtra(Intent.EXTRA_TEXT);
        if (Intent.ACTION_VIEW.equals(i.getAction()) && u != null && ("nekuno".equals(u.getScheme()) || "cocuyo".equals(u.getScheme()) || ("https".equals(u.getScheme()) && "nek.uno".equals(u.getHost())))) { if (!"https".equals(u.getScheme()) || u.getFragment() != null) open("code", u.toString()); } else if (text != null && text.contains("https://nek.uno/#")) open("code", text.substring(text.indexOf("https://nek.uno/#")).split("\\s")[0]); else if (text != null && (text.contains("nekuno:") || text.contains("cocuyo:"))) { int k = text.contains("nekuno:") ? text.indexOf("nekuno:") : text.indexOf("cocuyo:"); open("code", text.substring(k).split("\\s")[0]); } else if (u != null && "content".equals(u.getScheme())) read(u);
        i.setAction(null); // do not take it twice after a rotation
    }
    private void read(Uri u) { new Thread(() -> { try (InputStream in = getContentResolver().openInputStream(u)) { ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[16384]; int n; while (in != null && (n = in.read(b)) > 0) { o.write(b, 0, n); if (o.size() > 16 << 20) throw new IOException("too big"); } String d = Base64.encodeToString(o.toByteArray(), Base64.NO_WRAP), name = name(u); ui.post(() -> open(name, d)); } catch (IOException | RuntimeException e) { ui.post(() -> open("unreadable", "")); } }).start(); }
    private String name(Uri u) { try (Cursor c = getContentResolver().query(u, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) { if (c != null && c.moveToFirst() && c.getString(0) != null) return c.getString(0); } catch (RuntimeException ignored) { } return "file"; }

    void pick() { Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT); i.addCategory(Intent.CATEGORY_OPENABLE); i.setType("*/*"); try { startActivityForResult(i, PICK); } catch (RuntimeException ignored) { } }
    /** One photo for a page about yourself. The picker of the system shows it; the app needs no permission to look at the gallery. */
    void pickPhoto() { Intent i = new Intent(Intent.ACTION_GET_CONTENT); i.addCategory(Intent.CATEGORY_OPENABLE); i.setType("image/*"); try { startActivityForResult(i, PHOTO); } catch (RuntimeException ignored) { } }
    /** Turned the right way up and made small enough to hand over. Every format the phone knows works, HEIC too. */
    private void photo(Uri u) { new Thread(() -> { String d = ""; try { Bitmap b; if (Build.VERSION.SDK_INT >= 28) b = ImageDecoder.decodeBitmap(ImageDecoder.createSource(getContentResolver(), u), (dec, info, src) -> { int m = Math.max(info.getSize().getWidth(), info.getSize().getHeight()); dec.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE); if (m > 1800) dec.setTargetSampleSize((m + 1799) / 1800); }); else b = older(u); ByteArrayOutputStream o = new ByteArrayOutputStream(); b.compress(Bitmap.CompressFormat.JPEG, 92, o); d = Base64.encodeToString(o.toByteArray(), Base64.NO_WRAP); } catch (IOException | RuntimeException | OutOfMemoryError ignored) { } js("window.__photo&&window.__photo(" + quote(d) + ")"); }).start(); }
    private Bitmap older(Uri u) throws IOException {
        BitmapFactory.Options o = new BitmapFactory.Options(); o.inJustDecodeBounds = true; try (InputStream in = getContentResolver().openInputStream(u)) { BitmapFactory.decodeStream(in, null, o); } o.inJustDecodeBounds = false; o.inSampleSize = 1; while (Math.max(o.outWidth, o.outHeight) / o.inSampleSize > 1800) o.inSampleSize *= 2;
        int turn = 0; try (InputStream in = getContentResolver().openInputStream(u)) { int k = new ExifInterface(in).getAttributeInt(ExifInterface.TAG_ORIENTATION, 1); turn = k == 6 ? 90 : k == 3 ? 180 : k == 8 ? 270 : 0; } catch (IOException | RuntimeException ignored) { }
        try (InputStream in = getContentResolver().openInputStream(u)) { Bitmap b = BitmapFactory.decodeStream(in, null, o); if (b == null) throw new IOException("not a picture"); if (turn == 0) return b; Matrix m = new Matrix(); m.postRotate(turn); return Bitmap.createBitmap(b, 0, 0, b.getWidth(), b.getHeight(), m, true); }
    }
    void save(String name, byte[] data, String type) { toSave = data; Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT); i.addCategory(Intent.CATEGORY_OPENABLE); i.setType(type); i.putExtra(Intent.EXTRA_TITLE, name); try { startActivityForResult(i, SAVE); } catch (RuntimeException ignored) { } }

    @Override protected void onActivityResult(int code, int result, Intent data) {
        if (result != RESULT_OK || data == null || data.getData() == null) return; Uri u = data.getData(); if (code == PICK) read(u); else if (code == PHOTO) photo(u); else if (code == SAVE && toSave != null) { byte[] b = toSave; toSave = null; new Thread(() -> { try (OutputStream o = getContentResolver().openOutputStream(u)) { if (o != null) o.write(b); } catch (IOException | RuntimeException ignored) { } }).start(); }
    }
    @Override public void onRequestPermissionsResult(int code, String[] names, int[] got) { if (code == ASK_NOTIFY) { js("window.__noted&&window.__noted()"); return; } if ((code == ASK_CAMERA || code == ASK_MIC) && camera != null) { PermissionRequest r = camera; camera = null; if (got.length > 0 && got[0] == PackageManager.PERMISSION_GRANTED) r.grant(new String[]{code == ASK_MIC ? PermissionRequest.RESOURCE_AUDIO_CAPTURE : PermissionRequest.RESOURCE_VIDEO_CAPTURE}); else r.deny(); } }
    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); setIntent(i); take(i); }
    @Override public void onBackPressed() { if (web == null || !ready) { super.onBackPressed(); return; } web.evaluateJavascript("!!(window.__back&&window.__back())", v -> { if (!"true".equals(v)) moveTaskToBack(true); }); }

    // Stay reachable for a few minutes after leaving the screen, then sleep to spare the battery.
    @Override protected void onStop() { super.onStop(); front = false; ui.postDelayed(rest, 5 * 60000); }
    @Override protected void onStart() { super.onStart(); front = true; ui.removeCallbacks(rest); if (away && web != null) { away = false; awake = ready; web.resumeTimers(); web.onResume(); bridge.lanResume(); } }
    @Override protected void onDestroy() { awake = false; ui.removeCallbacksAndMessages(null); if (bridge != null) bridge.close(); if (web != null) { root.removeView(web); web.destroy(); web = null; } super.onDestroy(); }
}
