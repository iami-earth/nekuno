package app.nekuno;

import android.content.*;
import android.database.*;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.*;

/** Lets the app the owner chooses in the share sheet read one prepared file, and nothing else. */
public class ShareProvider extends ContentProvider {
    @Override public boolean onCreate() { return true; }
    private File file(Uri u) throws FileNotFoundException { String n = u.getLastPathSegment(); if (n == null || !n.matches("[A-Za-z0-9._-]+") || n.startsWith(".")) throw new FileNotFoundException(); File f = new File(new File(getContext().getCacheDir(), "share"), n); if (!f.isFile()) throw new FileNotFoundException(); return f; }
    @Override public ParcelFileDescriptor openFile(Uri u, String mode) throws FileNotFoundException { return ParcelFileDescriptor.open(file(u), ParcelFileDescriptor.MODE_READ_ONLY); }
    @Override public String getType(Uri u) { String n = String.valueOf(u.getLastPathSegment()); return n.endsWith(".apk") ? "application/vnd.android.package-archive" : n.endsWith(".jpg") ? "image/jpeg" : n.endsWith(".mp4") ? "video/mp4" : n.endsWith(".webm") ? "video/webm" : "application/octet-stream"; }
    @Override public Cursor query(Uri u, String[] cols, String s, String[] a, String o) { if (cols == null) cols = new String[]{OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE}; MatrixCursor c = new MatrixCursor(cols, 1); try { File f = file(u); Object[] r = new Object[cols.length]; for (int i = 0; i < cols.length; i++) r[i] = OpenableColumns.DISPLAY_NAME.equals(cols[i]) ? (f.getName().startsWith("nekuno-") ? "nekuno.jpg" : f.getName().startsWith("film-") ? "nekuno" + f.getName().substring(f.getName().lastIndexOf('.')) : f.getName()) : OpenableColumns.SIZE.equals(cols[i]) ? (Object) f.length() : null; c.addRow(r); } catch (FileNotFoundException ignored) { } return c; }
    @Override public Uri insert(Uri u, ContentValues v) { return null; } @Override public int delete(Uri u, String s, String[] a) { return 0; } @Override public int update(Uri u, ContentValues v, String s, String[] a) { return 0; }
}
