package app.nekuno;

import java.io.*;
import java.nio.*;
import java.util.Arrays;

/**
 * Lets a copy of the app carry a sealed note. The note is an extra entry in the APK Signing Block, a place Android's
 * signature check reads around: the app itself stays bit-for-bit what was signed, and the signature stays valid.
 */
final class GiftApk {
    static final int ID = 0x636f6379; // "cocy"
    private static final byte[] MAGIC = "APK Sig Block 42".getBytes(java.nio.charset.StandardCharsets.US_ASCII);
    static final int MAX = 16384;

    private static final class Layout { int block, cd, eocd; byte[] pairs; }

    private static Layout parse(ByteBuffer b, int size) throws IOException {
        Layout l = new Layout(); l.eocd = -1;
        for (int i = size - 22; i >= 0 && i > size - 22 - 65536; i--) if (b.getInt(i) == 0x06054b50 && (b.getShort(i + 20) & 0xffff) == size - 22 - i) { l.eocd = i; break; }
        if (l.eocd < 0) throw new IOException("not a zip");
        l.cd = b.getInt(l.eocd + 16);
        if (l.cd < 32 || l.cd > l.eocd) throw new IOException("bad directory");
        for (int i = 0; i < 16; i++) if (b.get(l.cd - 16 + i) != MAGIC[i]) throw new IOException("no signing block");
        long n = b.getLong(l.cd - 24);
        if (n < 24 || n > l.cd - 8) throw new IOException("bad block");
        l.block = (int) (l.cd - n - 8);
        if (b.getLong(l.block) != n) throw new IOException("block sizes differ");
        l.pairs = new byte[(int) (n - 24)];
        ByteBuffer d = b.duplicate(); d.position(l.block + 8); d.get(l.pairs);
        return l;
    }

    static byte[] read(byte[] apk) throws IOException {
        ByteBuffer b = ByteBuffer.wrap(apk).order(ByteOrder.LITTLE_ENDIAN);
        ByteBuffer p = ByteBuffer.wrap(parse(b, apk.length).pairs).order(ByteOrder.LITTLE_ENDIAN);
        while (p.remaining() >= 12) {
            long n = p.getLong(); if (n < 4 || n > p.remaining()) break; int id = p.getInt();
            if (id == ID) { byte[] v = new byte[(int) n - 4]; p.get(v); return v; }
            p.position(p.position() + (int) n - 4);
        }
        return null;
    }

    static byte[] write(byte[] apk, byte[] gift) throws IOException {
        if (gift.length > MAX) throw new IOException("gift too large");
        ByteBuffer b = ByteBuffer.wrap(apk).order(ByteOrder.LITTLE_ENDIAN);
        Layout l = parse(b, apk.length);
        ByteArrayOutputStream keep = new ByteArrayOutputStream();
        ByteBuffer p = ByteBuffer.wrap(l.pairs).order(ByteOrder.LITTLE_ENDIAN);
        while (p.remaining() >= 12) { // copy every entry except an older gift
            int at = p.position(); long n = p.getLong(); if (n < 4 || n > p.remaining()) throw new IOException("bad entry"); int id = p.getInt();
            p.position(at + 8 + (int) n); if (id != ID) keep.write(l.pairs, at, 8 + (int) n);
        }
        int pairs = keep.size() + 12 + gift.length; long size = pairs + 24;
        ByteBuffer o = ByteBuffer.allocate(l.block + 8 + pairs + 24 + (apk.length - l.cd)).order(ByteOrder.LITTLE_ENDIAN);
        o.put(apk, 0, l.block).putLong(size).put(keep.toByteArray()).putLong(4 + gift.length).putInt(ID).put(gift).putLong(size).put(MAGIC);
        int cd = o.position(); o.put(apk, l.cd, apk.length - l.cd); o.putInt(cd + (l.eocd - l.cd) + 16, cd);
        return o.array();
    }

    static byte[] load(File f) throws IOException {
        byte[] b = new byte[(int) f.length()];
        try (DataInputStream i = new DataInputStream(new FileInputStream(f))) { i.readFully(b); }
        return b;
    }
}
