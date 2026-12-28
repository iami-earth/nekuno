package app.nekuno;

import java.io.*;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.util.Base64;
import java.util.concurrent.*;

/**
 * A browser on the same Wi-Fi that opened Cocuyo from this phone: one WebSocket (RFC 6455), binary messages only.
 * It carries exactly the same bytes as the pipes between two phones, already encrypted and signed by the layer above.
 */
final class Visitor {
    private static final int MAX = 1 << 20;
    final String id; private final Socket c; private final DataInputStream in; private final OutputStream out; private final LanMesh.Listener ears; private final LinkedBlockingQueue<byte[]> q = new LinkedBlockingQueue<>(400); private volatile boolean open = true;

    Visitor(String id, Socket c, InputStream in, OutputStream out, LanMesh.Listener ears) { this.id = id; this.c = c; this.in = new DataInputStream(in); this.out = out; this.ears = ears; }

    static String accept(String key) { try { return Base64.getEncoder().encodeToString(MessageDigest.getInstance("SHA-1").digest((key.trim() + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").getBytes(StandardCharsets.US_ASCII))); } catch (NoSuchAlgorithmException e) { throw new IllegalStateException(e); } }

    /** Answers the handshake and stays until one side leaves. */
    void stay(String key) throws IOException {
        out.write(("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: " + accept(key) + "\r\n\r\n").getBytes(StandardCharsets.US_ASCII)); out.flush(); c.setTcpNoDelay(true); c.setSoTimeout(100000);
        Thread w = new Thread(this::write, "visitor"); w.setDaemon(true); w.start(); ears.up(id); try { read(); } finally { close(); w.interrupt(); ears.down(id); }
    }
    void send(byte[] b) { if (open && b.length <= MAX) q.offer(b); }
    void close() { open = false; try { c.close(); } catch (IOException ignored) { } }

    private void read() {
        ByteArrayOutputStream whole = null; try { while (open) {
            int a = in.readUnsignedByte(), b = in.readUnsignedByte(), op = a & 15; long n = b & 127; if (n == 126) n = in.readUnsignedShort(); else if (n == 127) n = in.readLong();
            if ((b & 128) == 0 || n < 0 || n > MAX) return; byte[] k = new byte[4], d = new byte[(int) n]; in.readFully(k); in.readFully(d); for (int i = 0; i < d.length; i++) d[i] ^= k[i & 3];
            if (op == 9) { frame(10, d); continue; } if (op == 10) continue; if (op != 2 && op != 0) return; boolean last = (a & 128) != 0;
            if (op == 2 && last) { ears.message(id, d); continue; } if (op == 2) whole = new ByteArrayOutputStream(); if (whole == null || whole.size() + d.length > MAX) return; whole.write(d); if (last) { ears.message(id, whole.toByteArray()); whole = null; }
        } } catch (IOException | RuntimeException ignored) { }
    }
    private void write() { try { while (open) { byte[] b = q.poll(25, TimeUnit.SECONDS); if (b == null) frame(9, new byte[0]); else frame(2, b); } } catch (IOException | InterruptedException e) { close(); } }
    private synchronized void frame(int op, byte[] d) throws IOException {
        ByteArrayOutputStream h = new ByteArrayOutputStream(); h.write(128 | op); if (d.length < 126) h.write(d.length); else if (d.length < 65536) { h.write(126); h.write(d.length >> 8); h.write(d.length); } else { h.write(127); for (int i = 0; i < 4; i++) h.write(0); h.write(d.length >> 24); h.write(d.length >> 16); h.write(d.length >> 8); h.write(d.length); } out.write(h.toByteArray()); out.write(d); out.flush();
    }
}
