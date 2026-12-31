package app.nekuno;

import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import javax.net.ssl.*;

/** Asks a public notice board one question, "anything new under these labels?". Then it hangs up, or stays on the line. It can read no contents. */
final class Peek {
    /** Somebody who stays on the line: gets the socket (to hang up from outside), and hears what is there, then every new note as it comes. */
    interface Heard { void line(Socket s); void alive(); void ids(Set<String> ids); }
    static Set<String> look(String url, List<String> tags, long since, int timeout) throws IOException { return ask(url, tags, since, timeout, null); }
    /** Returns only when the line is cut, or when it was silent for longer than "quiet": every board calls now and then to see who is still there. */
    static void listen(String url, List<String> tags, long since, int quiet, Heard h) throws IOException { ask(url, tags, since, quiet, h); }
    /** The same letter hangs on several boards under different numbers, so it is known by what it holds. Notes that are only housekeeping between two phones carry a mark, and ring for nobody. */
    private static String note(String t) {
        if (t.matches("(?s).*\\[\"s\"\\s*,\\s*\"1\"\\].*")) return null; int k = t.indexOf("\"content\":\""), e = k < 0 ? -1 : t.indexOf('"', k + 11);
        if (e > 0) try { byte[] d = java.security.MessageDigest.getInstance("SHA-256").digest(Base64.getDecoder().decode(t.substring(k + 11, e).replace("\\/", "/"))); StringBuilder s = new StringBuilder(); for (int i = 0; i < 8; i++) s.append(String.format("%02x", d[i])); return s.toString(); } catch (java.security.GeneralSecurityException | RuntimeException ignored) { }
        k = t.indexOf("\"id\":\""); return k > 0 && t.length() > k + 70 ? t.substring(k + 6, k + 70) : null;
    }
    private static Set<String> ask(String url, List<String> tags, long since, int timeout, Heard h) throws IOException {
        boolean mq = url.startsWith("mqtt+"); URI u = URI.create(mq ? url.substring(5) : url); boolean tls = u.getScheme().equals("wss"); int port = u.getPort() > 0 ? u.getPort() : tls ? 443 : 80; Set<String> ids = new LinkedHashSet<>(); long end = h == null ? System.currentTimeMillis() + timeout : Long.MAX_VALUE; boolean open = false; Socket raw = new Socket(); if (h != null) h.line(raw);
        try {
            raw.connect(new InetSocketAddress(u.getHost(), port), Math.min(8000, timeout)); raw.setSoTimeout(Math.min(9000, timeout)); Socket s = raw;
            if (tls) { SSLSocket x = (SSLSocket) ((SSLSocketFactory) SSLSocketFactory.getDefault()).createSocket(raw, u.getHost(), port, true); SSLParameters p = x.getSSLParameters(); p.setEndpointIdentificationAlgorithm("HTTPS"); x.setSSLParameters(p); x.startHandshake(); s = x; }
            OutputStream o = s.getOutputStream(); DataInputStream i = new DataInputStream(new BufferedInputStream(s.getInputStream())); byte[] key = new byte[16]; new java.security.SecureRandom().nextBytes(key); String path = u.getRawPath() == null || u.getRawPath().isEmpty() ? "/" : u.getRawPath(); if (h != null && path.equals("/board")) path += "?ear=1"; // our own boards then call every four minutes instead of twice a minute
            o.write(("GET " + path + " HTTP/1.1\r\nHost: " + u.getHost() + (u.getPort() > 0 ? ":" + port : "") + "\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: " + b64(key) + "\r\nSec-WebSocket-Version: 13\r\n" + (mq ? "Sec-WebSocket-Protocol: mqtt\r\n" : "") + "\r\n").getBytes(StandardCharsets.US_ASCII)); o.flush();
            StringBuilder head = new StringBuilder(); while (head.indexOf("\r\n\r\n") < 0) { int c = i.read(); if (c < 0 || head.length() > 16384) throw new IOException("no answer"); head.append((char) c); } if (!head.toString().split("\r\n")[0].contains(" 101")) throw new IOException("refused");
            if (mq) { byte[] id = new byte[6]; new java.security.SecureRandom().nextBytes(id); ByteArrayOutputStream c = new ByteArrayOutputStream(); text(c, "MQTT"); c.write(new byte[]{5, 2, 0, 60, 0}); text(c, "cy" + b64(id).replaceAll("[^A-Za-z0-9]", "x")); packet(o, 0x10, c.toByteArray()); }
            else { StringBuilder q = new StringBuilder("[\"REQ\",\"p\",{\"kinds\":[4277],\"since\":" + since + ",\"limit\":30,\"#x\":["); for (int k = 0; k < tags.size(); k++) { String t = tags.get(k); if (!t.matches("[0-9a-f]{1,64}")) continue; if (q.charAt(q.length() - 1) != '[') q.append(','); q.append('"').append(t).append('"'); } frame(o, 1, q.append("]}]").toString().getBytes(StandardCharsets.UTF_8)); }
            ByteArrayOutputStream msg = new ByteArrayOutputStream(); byte[] rest = new byte[0];
            while (System.currentTimeMillis() < end) {
                int a = i.readUnsignedByte(), b = i.readUnsignedByte(); long n = b & 127; if (n == 126) n = i.readUnsignedShort(); else if (n == 127) n = i.readLong(); if (n < 0 || n > 262144) throw new IOException("too much"); byte[] m = (b & 128) != 0 ? new byte[4] : null; if (m != null) i.readFully(m); byte[] d = new byte[(int) n]; i.readFully(d); if (m != null) for (int k = 0; k < d.length; k++) d[k] ^= m[k & 3];
                if (h != null) h.alive(); int op = a & 15; if (op == 8) break; if (op == 9) { frame(o, 10, d); continue; } if (op == 10) continue; msg.write(d); if ((a & 128) == 0) continue;
                if (mq) { byte[] all = msg.toByteArray(); msg.reset(); rest = join(rest, all); for (;;) { int k = 1, len = 0, sh = 0; boolean whole = false; while (k < rest.length && k < 5) { int c = rest[k++] & 255; len |= (c & 127) << sh; sh += 7; if ((c & 128) == 0) { whole = true; break; } } if (!whole || rest.length < k + len) break; int type = (rest[0] & 255) >> 4; byte[] p = Arrays.copyOfRange(rest, k, k + len); rest = Arrays.copyOfRange(rest, k + len, rest.length);
                    if (type == 2) { if (p.length < 2 || p[1] != 0) throw new IOException("refused"); ByteArrayOutputStream c = new ByteArrayOutputStream(); c.write(new byte[]{0, 1, 0}); for (String g : tags) if (g.matches("[0-9a-f]{1,64}")) { text(c, "cocuyo3/m/" + g + "/+"); c.write(0); } packet(o, 0x82, c.toByteArray()); }
                    else if (type == 9) { end = Math.min(end, System.currentTimeMillis() + 2500); raw.setSoTimeout(2500); }
                    else if (type == 3 && p.length > 2) { int n2 = (p[0] & 255) << 8 | p[1] & 255; if (p.length >= 2 + n2) { String topic = new String(p, 2, n2, StandardCharsets.UTF_8); String n3 = topic.substring(topic.lastIndexOf('/') + 1); if (!n3.endsWith("q")) ids.add(n3); } } } continue; }
                String t = msg.toString("UTF-8"); msg.reset();
                if (t.startsWith("[\"EVENT\"")) { String who = note(t); if (who == null) continue; if (open) h.ids(Collections.singleton(who)); else ids.add(who); } else if (t.startsWith("[\"CLOSED\"")) { if (h != null) throw new IOException("refused"); break; } else if (t.startsWith("[\"EOSE\"")) { if (h == null) break; open = true; raw.setSoTimeout(timeout); h.ids(ids); }
            }
            frame(o, 8, new byte[0]); return ids;
        } catch (SocketTimeoutException e) { if (mq && end < System.currentTimeMillis() + timeout) return ids; throw e; // a broker says nothing when there is nothing more
        } finally { try { raw.close(); } catch (IOException ignored) { } }
    }
    private static void text(ByteArrayOutputStream c, String s) throws IOException { byte[] b = s.getBytes(StandardCharsets.UTF_8); c.write(b.length >> 8); c.write(b.length); c.write(b); }
    private static void packet(OutputStream o, int h, byte[] d) throws IOException { ByteArrayOutputStream f = new ByteArrayOutputStream(); f.write(h); int n = d.length; do { int c = n % 128; n /= 128; f.write(n > 0 ? c | 128 : c); } while (n > 0); f.write(d); frame(o, 2, f.toByteArray()); }
    private static byte[] join(byte[] a, byte[] b) { byte[] c = Arrays.copyOf(a, a.length + b.length); System.arraycopy(b, 0, c, a.length, b.length); return c; }
    private static void frame(OutputStream o, int op, byte[] d) throws IOException { ByteArrayOutputStream f = new ByteArrayOutputStream(); f.write(128 | op); if (d.length < 126) f.write(128 | d.length); else { f.write(128 | 126); f.write(d.length >> 8); f.write(d.length); } byte[] m = new byte[4]; new java.security.SecureRandom().nextBytes(m); f.write(m); for (int k = 0; k < d.length; k++) f.write(d[k] ^ m[k & 3]); o.write(f.toByteArray()); o.flush(); }
    private static String b64(byte[] b) { String c = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"; StringBuilder s = new StringBuilder(); for (int k = 0; k < b.length; k += 3) { int v = (b[k] & 255) << 16 | (k + 1 < b.length ? (b[k + 1] & 255) << 8 : 0) | (k + 2 < b.length ? b[k + 2] & 255 : 0); s.append(c.charAt(v >> 18)).append(c.charAt(v >> 12 & 63)).append(k + 1 < b.length ? c.charAt(v >> 6 & 63) : '=').append(k + 2 < b.length ? c.charAt(v & 63) : '='); } return s.toString(); }
}
